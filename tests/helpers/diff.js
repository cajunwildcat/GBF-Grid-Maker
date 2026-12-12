// Lists the differences between two JSON-like values as "path: before -> after" lines.
function differences(before, after, path = "") {
    if (Object.is(before, after)) return [];
    const isObject = value => value !== null && typeof value === "object";
    if (!isObject(before) || !isObject(after) || Array.isArray(before) !== Array.isArray(after)) {
        return [`${path || "(root)"}: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`];
    }
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    return keys.flatMap(key => differences(before[key], after[key], path ? `${path}.${key}` : key));
}

module.exports = { differences };
