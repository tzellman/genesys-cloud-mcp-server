export function errorResult(errorMessage) {
    return {
        isError: true,
        content: [
            {
                type: "text",
                text: JSON.stringify({ errorMessage }),
            },
        ],
    };
}
