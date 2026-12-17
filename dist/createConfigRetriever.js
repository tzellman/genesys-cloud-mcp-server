import { z } from "zod";
const genesysAuthConfigSchema = z.object({
    GENESYSCLOUD_REGION: z.string({
        error: "Missing environment variable: GENESYSCLOUD_REGION",
    }),
    GENESYSCLOUD_OAUTHCLIENT_ID: z.string({
        error: "Missing environment variable: GENESYSCLOUD_OAUTHCLIENT_ID",
    }),
    GENESYSCLOUD_OAUTHCLIENT_SECRET: z.string({
        error: "Missing environment variable: GENESYSCLOUD_OAUTHCLIENT_SECRET",
    }),
});
export function createConfigRetriever(env) {
    return {
        getGenesysCloudConfig: () => {
            const genesysAuthConfig = genesysAuthConfigSchema.safeParse(env);
            if (!genesysAuthConfig.success) {
                const failureReason = [
                    "Failed to parse environment variables",
                    ...genesysAuthConfig.error.issues.map((i) => i.message),
                ].join("\n");
                return {
                    success: false,
                    reason: failureReason,
                };
            }
            return {
                success: true,
                value: {
                    region: genesysAuthConfig.data.GENESYSCLOUD_REGION,
                    oAuthClientId: genesysAuthConfig.data.GENESYSCLOUD_OAUTHCLIENT_ID,
                    oAuthClientSecret: genesysAuthConfig.data.GENESYSCLOUD_OAUTHCLIENT_SECRET,
                },
            };
        },
    };
}
/**
 * The `_meta` key under which a tool result reports a structured error verdict
 * (e.g. `"not_found"`), read from `ERROR_KIND_META_KEY`. Unset or empty means
 * results carry no verdict, so their output is unchanged.
 */
export function readErrorKindMetaKey(env) {
    const key = env.ERROR_KIND_META_KEY?.trim();
    return key ? key : undefined;
}
