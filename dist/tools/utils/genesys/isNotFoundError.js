/**
 * Checks if an object is a Not Found error.
 */
export function isNotFoundError(obj) {
    if (typeof obj === "object" && obj !== null) {
        const error = obj;
        return error.status === 404;
    }
    return false;
}
