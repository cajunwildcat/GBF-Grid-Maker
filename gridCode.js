// Grid codes: the packed grid in share URLs (?g=<code>). A grid code is a bit stream written in base64url
// (A–Z a–z 0–9 - _), six bits per character, most significant bit first. Bits read past the end are 0, so
// trailing "A"s (all-zero characters) are left out.
//
// The first bit is the format version: 0 is the format below. A 1 is reserved for a future format, so any
// change to the layout or a field's width, or to an existing enum value's code, must use it (old links must
// keep decoding). Appending values to an enum list or an option set is fine.
//
// Item IDs are packed from their digits alone, without the item data, so links never depend on the data's
// contents or order. Every ID that doesn't fit its expected pattern is written as an escaped UTF-8 string,
// so any ID survives a round trip. Uncap levels are always written in full, so a link keeps its meaning when
// an item later gains an uncap.
//
// Layout (version 0), every slot in order, each starting with a presence bit:
//   version (1 bit, 0)
//   class (1 + classId)
//   skill1–skill3 (1 + abilityId each)
//   char1–char8 (1 + characterId, level, character awakening)
//   mh, wp1–wp12 (1 + weaponId, level, weapon awakening, BF)
//   s-main, s-support, s1–s4, s-sub1, s-sub2 (1 + summonId, level)
//   quick summon (enum)
//   selectable weapon skills: per selection 1, key (4 bits), option (5 bits: its index in the option set,
//     31 = escaped string); then 0
//   shield, mino (1 + number each)
//   bullets: per bullet 1, slot index (3 bits), bullet ID; then 0

const gridCodeAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const gridCodeVersion = 0;

// Enum values. Append only: a value's index is its code. Index 0 costs one bit; the others cost 1 + width
// bits, and the all-ones code of that width is an escaped string for values not in the list.
const gridCodeEnums = {
    characterAwakening: { width: 3, values: ["balanced", "attack", "defense", "multiattack", "none", null] },
    weaponAwakening: { width: 4, values: [null, "attack", "defense", "special", "ca", "skill", "healing", "multiattack", "empty"] },
    bf: { width: 4, values: [null, "atk", "skill", "ca", "ma", "dsr", "hp", "def", "dot"] },
    quickSummon: { width: 3, values: [null, "main", "1", "2", "3", "4", "sub1", "sub2"] }
};
// Selectable weapon skill keys, by their 4-bit code. Append only.
const gridCodeSelectableKeys = ["opusSkill2", "opusSkill3", "ultimaSkill1", "ultimaSkill2", "ultimaSkill3",
    "draconicSkill2", "draconicSkill3", "destroyerSkill3", "ccwSkill2"];
// Uncap levels: "0"–"6" or a transcendence stage "t1"–"t5". The common ones have the shortest codes; the
// rest are "1101" and a 3-bit index into gridCodeRareLevels, whose last index is an escaped string.
const gridCodeLevels = [["5", "00"], ["4", "01"], ["t5", "100"], ["3", "101"], ["0", "1100"]];
const gridCodeRareLevels = ["1", "2", "6", "t1", "t2", "t3", "t4"];
// Weapon codes in class ability IDs (e.g. "440301_bw_ex1"), by their 4-bit code. Append only.
const gridCodeAbilityWeapons = ["sw", "kn", "sp", "ax", "wa", "gu", "me", "bw", "mc", "kt"];
const gridCodeAbilityKinds = ["ex", "s", "umex"];

const gridCodeWeaponSlots = ["mh", "wp1", "wp2", "wp3", "wp4", "wp5", "wp6", "wp7", "wp8", "wp9", "wp10", "wp11", "wp12"];
const gridCodeSummonSlots = ["s-main", "s-support", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2"];

class GridCodeWriter {
    constructor() { this.bits = []; }
    put(value, width) {
        for (let i = width - 1; i >= 0; i--) this.bits.push(Math.floor(value / 2 ** i) % 2);
    }
    flag(value) { this.put(value ? 1 : 0, 1); }
    // Unsigned integer of any size: 3-bit groups, least significant first, each after a "more follows" bit.
    varUint(value) {
        do {
            const group = value % 8;
            value = Math.floor(value / 8);
            this.flag(value > 0);
            this.put(group, 3);
        } while (value > 0);
    }
    string(value) {
        const bytes = new TextEncoder().encode(value);
        this.varUint(bytes.length);
        bytes.forEach(byte => this.put(byte, 8));
    }
    toString() {
        let code = "";
        for (let i = 0; i < this.bits.length; i += 6) {
            let value = 0;
            for (let j = 0; j < 6; j++) value = value * 2 + (this.bits[i + j] ?? 0);
            code += gridCodeAlphabet[value];
        }
        return code.replace(/A+$/, "");
    }
}

class GridCodeReader {
    constructor(code) {
        this.bits = [];
        for (const char of code) {
            const value = gridCodeAlphabet.indexOf(char);
            if (value < 0) throw new Error(`Invalid grid code character "${char}"`);
            for (let i = 5; i >= 0; i--) this.bits.push((value >> i) & 1);
        }
        this.position = 0;
    }
    take(width) {
        let value = 0;
        for (let i = 0; i < width; i++) value = value * 2 + (this.bits[this.position++] ?? 0);
        return value;
    }
    flag() { return this.take(1) === 1; }
    varUint() {
        let value = 0, scale = 1, more;
        do {
            more = this.flag();
            value += this.take(3) * scale;
            scale *= 8;
            if (scale > 2 ** 48) throw new Error("Invalid grid code number");
        } while (more);
        return value;
    }
    string() {
        // A string may run past the end of the code: its last bytes can end in zeros that were left out.
        const length = this.varUint();
        if (length > 4096) throw new Error("Invalid grid code string");
        return new TextDecoder().decode(Uint8Array.from({ length }, () => this.take(8)));
    }
}

const gridCodeEmpty = value => value === undefined || value === null || value === "";

function writeGridCodeEnum(writer, name, value) {
    const { width, values } = gridCodeEnums[name];
    const index = values.indexOf(gridCodeEmpty(value) ? null : value);
    if (index === 0) return writer.flag(false);
    writer.flag(true);
    if (index > 0) return writer.put(index - 1, width);
    writer.put(2 ** width - 1, width);
    writer.string(String(value));
}

function readGridCodeEnum(reader, name) {
    const { width, values } = gridCodeEnums[name];
    if (!reader.flag()) return values[0];
    const code = reader.take(width);
    if (code === 2 ** width - 1) return reader.string();
    if (code + 1 >= values.length) throw new Error(`Unknown ${name} code ${code}`);
    return values[code + 1];
}

function writeGridCodeLevel(writer, level) {
    level = gridCodeEmpty(level) ? "" : String(level);
    const common = gridCodeLevels.find(([value]) => value === level);
    if (common) return [...common[1]].forEach(bit => writer.put(Number(bit), 1));
    [1, 1, 0, 1].forEach(bit => writer.put(bit, 1));
    const index = gridCodeRareLevels.indexOf(level);
    writer.put(index >= 0 ? index : 7, 3);
    if (index < 0) writer.string(level);
}

function readGridCodeLevel(reader) {
    let prefix = "";
    while (prefix.length < 4) {
        prefix += reader.take(1);
        const common = gridCodeLevels.find(([, code]) => code === prefix);
        if (common) return common[0];
    }
    if (prefix !== "1101") throw new Error(`Unknown level code ${prefix}`);
    const index = reader.take(3);
    if (index < gridCodeRareLevels.length) return gridCodeRareLevels[index];
    if (index !== 7) throw new Error(`Unknown level code ${index}`);
    return reader.string() || null;
}

// The rarity digit of a character, weapon or summon ID: "4" (SSR) 0, "3" 10, "2" 110, "1" 1110, any other
// digit 11110 and 4 bits. 11111 and a string is an ID that doesn't fit its pattern (rarity null).
function writeGridCodeRarity(writer, digit, id) {
    const short = { "4": [0], "3": [1, 0], "2": [1, 1, 0], "1": [1, 1, 1, 0] }[digit];
    if (short) return short.forEach(bit => writer.put(bit, 1));
    [1, 1, 1, 1].forEach(bit => writer.put(bit, 1));
    writer.flag(digit == null);
    if (digit == null) writer.string(id);
    else writer.put(Number(digit), 4);
}

// The rarity digit, or { id } for an escaped ID.
function readGridCodeRarity(reader) {
    for (const digit of ["4", "3", "2", "1"]) {
        if (!reader.flag()) return digit;
    }
    return reader.flag() ? { id: reader.string() } : String(reader.take(4));
}

// A digit that is usually 0: 0 is one bit, any other digit 1 and 4 bits.
function writeGridCodeDigit(writer, digit) {
    writer.flag(digit !== "0");
    if (digit !== "0") writer.put(Number(digit), 4);
}
const readGridCodeDigit = reader => reader.flag() ? String(reader.take(4)) : "0";

// Characters: 30 <rarity> 0 <3-digit serial> 00 <style>, e.g. 3040686000.
function writeCharacterIdCode(writer, id) {
    const match = /^30(\d)0(\d{3})00(\d)$/.exec(id);
    writeGridCodeRarity(writer, match?.[1], id);
    if (!match) return;
    writer.put(Number(match[2]), 10);
    writeGridCodeDigit(writer, match[3]);
}
function readCharacterIdCode(reader) {
    const rarity = readGridCodeRarity(reader);
    if (rarity.id !== undefined) return rarity.id;
    const serial = String(reader.take(10)).padStart(3, "0");
    if (serial.length > 3) throw new Error("Invalid character serial");
    return `30${rarity}0${serial}00${readGridCodeDigit(reader)}`;
}

// Weapons: 10 <rarity> <digit, usually 0> <type digit and 3-digit serial> 00, e.g. 1040910300, and the
// element-less wiki entries "<ID>_note".
function writeWeaponIdCode(writer, id) {
    const match = /^10(\d)(\d)(\d{4})00(_note)?$/.exec(id);
    writeGridCodeRarity(writer, match?.[1], id);
    if (!match) return;
    writeGridCodeDigit(writer, match[2]);
    writer.put(Number(match[3]), 14);
    writer.flag(match[4]);
}
function readWeaponIdCode(reader) {
    const rarity = readGridCodeRarity(reader);
    if (rarity.id !== undefined) return rarity.id;
    const digit = readGridCodeDigit(reader);
    const serial = String(reader.take(14)).padStart(4, "0");
    if (serial.length > 4) throw new Error("Invalid weapon serial");
    return `10${rarity}${digit}${serial}00${reader.flag() ? "_note" : ""}`;
}

// Summons: 20 <rarity> 0 <3-digit serial> 000, e.g. 2040461000.
function writeSummonIdCode(writer, id) {
    const match = /^20(\d)0(\d{3})000$/.exec(id);
    writeGridCodeRarity(writer, match?.[1], id);
    if (match) writer.put(Number(match[2]), 10);
}
function readSummonIdCode(reader) {
    const rarity = readGridCodeRarity(reader);
    if (rarity.id !== undefined) return rarity.id;
    const serial = String(reader.take(10)).padStart(3, "0");
    if (serial.length > 3) throw new Error("Invalid summon serial");
    return `20${rarity}0${serial}000`;
}

// Classes: <4 digits> 01, e.g. 440301: 0 and 14 bits, else 1 and the ID as a string.
function writeClassIdCode(writer, id) {
    const match = /^(\d{4})01$/.exec(id);
    writer.flag(!match);
    if (match) writer.put(Number(match[1]), 14);
    else writer.string(id);
}
function readClassIdCode(reader) {
    if (reader.flag()) return reader.string();
    const digits = String(reader.take(14)).padStart(4, "0");
    if (digits.length > 4) throw new Error("Invalid class ID");
    return `${digits}01`;
}

// Class abilities: <class ID>_<weapon>_<ex|s|umex><digit>[a], e.g. 440301_bw_umex3a: 0, the class's 4 digits
// (14 bits), weapon (4 bits), kind (2 bits), digit (4 bits) and the "a" (1 bit). Else 1 and a string.
function writeAbilityIdCode(writer, id) {
    const match = /^(\d{4})01_([a-z]{2})_(ex|s|umex)(\d)(a?)$/.exec(id);
    const weapon = match ? gridCodeAbilityWeapons.indexOf(match[2]) : -1;
    writer.flag(weapon < 0);
    if (weapon < 0) return writer.string(id);
    writer.put(Number(match[1]), 14);
    writer.put(weapon, 4);
    writer.put(gridCodeAbilityKinds.indexOf(match[3]), 2);
    writer.put(Number(match[4]), 4);
    writer.flag(match[5]);
}
function readAbilityIdCode(reader) {
    if (reader.flag()) return reader.string();
    const digits = String(reader.take(14)).padStart(4, "0");
    const weapon = gridCodeAbilityWeapons[reader.take(4)];
    const kind = gridCodeAbilityKinds[reader.take(2)];
    const number = reader.take(4);
    const suffix = reader.flag() ? "a" : "";
    if (digits.length > 4 || !weapon || !kind || number > 9) throw new Error("Invalid ability ID");
    return `${digits}01_${weapon}_${kind}${number}${suffix}`;
}

// Whole numbers (bullet, shield and mino IDs): 0 and the number, else 1 and a string.
function writeNumberIdCode(writer, id) {
    const number = /^(0|[1-9]\d{0,13})$/.test(id) ? Number(id) : null;
    writer.flag(number === null);
    if (number === null) writer.string(id);
    else writer.varUint(number);
}
const readNumberIdCode = reader => reader.flag() ? reader.string() : String(reader.varUint());

// A grid: { mc, skills[3], characters[8], weapons[13], summons[8], quickSummon, selectable, shield, mino,
// bullets[6] }. IDs are strings; empty slots are null. Characters are { id, level, awk }, weapons
// { id, level, awk, bf } and summons { id, level }, where level is "0"–"6" or "t1"–"t5". The slot orders are
// char1–char8, gridCodeWeaponSlots and gridCodeSummonSlots. selectable maps keys of gridCodeSelectableKeys to
// an option's first metatag. options.selectableOptions maps each key to its option set's first metatags.
function encodeGridCode(grid, { selectableOptions = {} } = {}) {
    const writer = new GridCodeWriter();
    writer.put(gridCodeVersion, 1);
    const slot = (value, write) => {
        writer.flag(!gridCodeEmpty(value));
        if (!gridCodeEmpty(value)) write(value);
    };
    const list = (values, length, write) => {
        if ((values ?? []).length > length) throw new Error(`More than ${length} slots`);
        for (let i = 0; i < length; i++) slot(values?.[i], write);
    };
    slot(grid.mc, id => writeClassIdCode(writer, String(id)));
    list(grid.skills, 3, id => writeAbilityIdCode(writer, String(id)));
    list(grid.characters, 8, character => {
        writeCharacterIdCode(writer, String(character.id));
        writeGridCodeLevel(writer, character.level);
        writeGridCodeEnum(writer, "characterAwakening", character.awk);
    });
    list(grid.weapons, gridCodeWeaponSlots.length, weapon => {
        writeWeaponIdCode(writer, String(weapon.id));
        writeGridCodeLevel(writer, weapon.level);
        writeGridCodeEnum(writer, "weaponAwakening", weapon.awk);
        writeGridCodeEnum(writer, "bf", weapon.bf);
    });
    list(grid.summons, gridCodeSummonSlots.length, summon => {
        writeSummonIdCode(writer, String(summon.id));
        writeGridCodeLevel(writer, summon.level);
    });
    writeGridCodeEnum(writer, "quickSummon", grid.quickSummon);
    const unknownKey = Object.keys(grid.selectable ?? {}).find(key => !gridCodeSelectableKeys.includes(key));
    if (unknownKey) throw new Error(`Unknown selectable weapon skill ${unknownKey}`);
    gridCodeSelectableKeys.forEach((key, keyCode) => {
        const value = grid.selectable?.[key];
        if (gridCodeEmpty(value)) return;
        writer.flag(true);
        writer.put(keyCode, 4);
        const option = (selectableOptions[key] ?? []).indexOf(String(value));
        writer.put(option >= 0 && option < 31 ? option : 31, 5);
        if (option < 0 || option >= 31) writer.string(String(value));
    });
    writer.flag(false);
    slot(grid.shield, id => writeNumberIdCode(writer, String(id)));
    slot(grid.mino, id => writeNumberIdCode(writer, String(id)));
    (grid.bullets ?? []).forEach((id, index) => {
        if (gridCodeEmpty(id)) return;
        if (index > 7) throw new Error("More than 8 bullet slots");
        writer.flag(true);
        writer.put(index, 3);
        writeNumberIdCode(writer, String(id));
    });
    writer.flag(false);
    return writer.toString();
}

// The grid encodeGridCode wrote (see there). Throws for an invalid code or an unknown format version.
function decodeGridCode(code, { selectableOptions = {} } = {}) {
    const reader = new GridCodeReader(code);
    const version = reader.take(1);
    if (version !== gridCodeVersion) throw new Error(`Unsupported grid code version ${version}`);
    const slot = read => reader.flag() ? read() : null;
    const list = (length, read) => Array.from({ length }, () => slot(read));
    const grid = {};
    grid.mc = slot(() => readClassIdCode(reader));
    grid.skills = list(3, () => readAbilityIdCode(reader));
    grid.characters = list(8, () => ({
        id: readCharacterIdCode(reader),
        level: readGridCodeLevel(reader),
        awk: readGridCodeEnum(reader, "characterAwakening")
    }));
    grid.weapons = list(gridCodeWeaponSlots.length, () => ({
        id: readWeaponIdCode(reader),
        level: readGridCodeLevel(reader),
        awk: readGridCodeEnum(reader, "weaponAwakening"),
        bf: readGridCodeEnum(reader, "bf")
    }));
    grid.summons = list(gridCodeSummonSlots.length, () => ({ id: readSummonIdCode(reader), level: readGridCodeLevel(reader) }));
    grid.quickSummon = readGridCodeEnum(reader, "quickSummon");
    grid.selectable = {};
    while (reader.flag()) {
        const key = gridCodeSelectableKeys[reader.take(4)];
        if (!key) throw new Error("Unknown selectable weapon skill");
        const option = reader.take(5);
        const value = option === 31 ? reader.string() : selectableOptions[key]?.[option];
        if (value === undefined) throw new Error(`Unknown ${key} option ${option}`);
        grid.selectable[key] = value;
    }
    grid.shield = slot(() => readNumberIdCode(reader));
    grid.mino = slot(() => readNumberIdCode(reader));
    grid.bullets = [];
    while (reader.flag()) grid.bullets[reader.take(3)] = readNumberIdCode(reader);
    grid.bullets = Array.from({ length: Math.max(6, grid.bullets.length) }, (_, i) => grid.bullets[i] ?? null);
    if (reader.position < reader.bits.length && reader.bits.slice(reader.position).some(Boolean)) {
        throw new Error("Invalid grid code: unexpected data at the end");
    }
    return grid;
}
