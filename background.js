function convertToWildcardPattern(url) {
    try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname;

        if (hostname.includes('.console.aws.amazon.com')) {
            return '*://*.console.aws.amazon.com/*';
        }

        if (hostname.includes('console.cloud.google.com')) {
            return '*://console.cloud.google.com/*';
        }

        if (hostname.includes('datadoghq.com')) {
            return '*://*.datadoghq.com/*';
        }

        const parts = hostname.split('.');
        if (parts.length >= 2) {
            const mainDomain = parts.slice(-2).join('.');
            return `*://*.${mainDomain}/*`;
        }

        return `*://${hostname}/*`;
    } catch (e) {
        console.error(`ID Hider Pro: Error converting URL to wildcard pattern`, e);
        return url;
    }
}

function autoAssignTag(site) {
    if (site.includes('console.aws.amazon.com')) return 'AWS';
    if (site.includes('console.cloud.google.com')) return 'Google Cloud';
    if (site.includes('datadoghq.com')) return 'Datadog';
    return 'Other';
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'elementSelected') {
        chrome.storage.local.get({ rules: [] }, (data) => {
            const rules = data.rules;
            const wildcardPattern = convertToWildcardPattern(request.url);
            const tag = autoAssignTag(wildcardPattern);
            rules.push({
                site: wildcardPattern,
                selector: request.selector,
                enabled: true,
                action: 'mosaic',
                tag: tag,
                locked: false
            });
            chrome.storage.local.set({ rules });
        });
    }
    return true;
});
