import { AzureOpenAI } from "openai";
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";

const endpoint = (process.env.AZURE_OAI_ENDPOINT || "").replace(
    /^['"]|['"]$/g,
    ""
);
const deploymentName = process.env.AZURE_OAI_DEPLOY || "";
const apiVersion = process.env.AZURE_OAI_API_VER || "";

/**
 * The Azure OpenAI deployment name. For Azure, this is passed as the `model`
 * argument on chat completion calls.
 */
export const azureDeploymentName = deploymentName;

/**
 * Whether the minimum Azure OpenAI configuration is present. Callers should use
 * this to degrade gracefully (e.g. fall back to deterministic behaviour) instead
 * of throwing when AI is not configured for the current environment.
 */
export function isAzureOpenAIConfigured(): boolean {
    return Boolean(endpoint && deploymentName && apiVersion);
}

let clientInstance: AzureOpenAI | null = null;

function getClient(): AzureOpenAI {
    if (!clientInstance) {
        const credential = new DefaultAzureCredential();
        const azureADTokenProvider = getBearerTokenProvider(
            credential,
            "https://cognitiveservices.azure.com/.default"
        );

        clientInstance = new AzureOpenAI({
            endpoint,
            azureADTokenProvider,
            apiVersion,
        });
    }
    return clientInstance;
}

export const getAzureOpenAIClient = getClient;