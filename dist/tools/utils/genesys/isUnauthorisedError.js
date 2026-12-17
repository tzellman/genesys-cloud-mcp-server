/**
 * Checks if an object is an Unauthorised error.
 */
export function isUnauthorisedError(obj) {
    if (typeof obj === "object" && obj !== null) {
        const error = obj;
        if (error.code && error.status) {
            return error.code === "not.authorized" && error.status === 403;
        }
    }
    return false;
}
