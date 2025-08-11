let currentTarget = null;
let highlighter = null;

function initializeHighlighter() {
    if (highlighter) return;
    highlighter = document.createElement('div');
    highlighter.style.position = 'absolute';
    highlighter.style.zIndex = '9999999';
    highlighter.style.backgroundColor = 'rgba(79, 70, 229, 0.3)';
    highlighter.style.border = '2px solid rgba(79, 70, 229, 0.8)';
    highlighter.style.borderRadius = '3px';
    highlighter.style.pointerEvents = 'none';
    highlighter.style.display = 'none';
    highlighter.style.transition = 'all 0.1s ease-in-out';
    document.body.appendChild(highlighter);
}

function updateHighlighter(target) {
    if (!target || !highlighter) return;
    const rect = target.getBoundingClientRect();
    highlighter.style.display = 'block';
    highlighter.style.width = `${rect.width}px`;
    highlighter.style.height = `${rect.height}px`;
    highlighter.style.top = `${rect.top + window.scrollY}px`;
    highlighter.style.left = `${rect.left + window.scrollX}px`;
}


function applyRules() {
    if (!chrome.runtime?.id) {
        console.error(`ID Hider Pro: Extension context invalidated`);
        return;
    }

    try {
        chrome.storage.local.get({ rules: [] }, (data) => {
            if (chrome.runtime.lastError || !chrome.runtime?.id) { return; }
            const rules = data.rules;
            const currentUrl = window.location.href;

            document.querySelectorAll('[data-id-hider-style]').forEach(el => {
                el.style.display = '';
                el.style.filter = '';
                el.removeAttribute('data-id-hider-style');
            });

            rules.forEach(rule => {
                if (rule.enabled && new RegExp(rule.site.replace(/\*/g, '.*')).test(currentUrl)) {
                    try {
                        document.querySelectorAll(rule.selector).forEach(element => {
                            if (rule.action === 'mosaic') {
                                element.style.filter = 'blur(5px)';
                            } else {
                                element.style.display = 'none';
                            }
                            element.setAttribute('data-id-hider-style', 'applied');
                        });
                    } catch (e) {
                        console.error(`ID Hider Pro: Invalid selector "${rule.selector}"`, e);
                    }
                }
            });
        });
    } catch (e) {
        console.error(`ID Hider Pro: Error applying rules`, e);
    }
}

function handleMouseMove(event) {
    currentTarget = event.target;
    updateHighlighter(currentTarget);
}

function handleMouseClick(event) {
    event.preventDefault();
    event.stopPropagation();

    if (currentTarget) {
        const selector = generateCssSelector(currentTarget);
        if (chrome.runtime?.id) {
            try {
                chrome.runtime.sendMessage({
                    type: 'elementSelected',
                    selector: selector,
                    url: window.location.href
                });
            } catch (e) {
                console.error(`ID Hider Pro: Error sending message`, e);
            }
        }
    }
    stopElementSelector();
}

function startElementSelector() {
    initializeHighlighter();
    document.body.style.cursor = 'crosshair';
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('click', handleMouseClick, true);
}

function stopElementSelector() {
    if (highlighter) {
        highlighter.style.display = 'none';
        highlighter.remove();
        highlighter = null;
    }
    document.body.style.cursor = 'default';
    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('click', handleMouseClick, true);
    currentTarget = null;
}

function generateCssSelector(el) {
    if (!(el instanceof Element)) return;
    if (el.id) {
        return `#${el.id.trim().replace(/\s+/g, ' ')}`;
    }

    const parts = [];
    while (el?.parentElement) {
        let part = el.tagName.toLowerCase();
        if (el.hasAttribute('data-testid')) {
            part += `[data-testid="${el.getAttribute('data-testid')}"]`;
            parts.unshift(part);
            break;
        }

        const siblings = Array.from(el.parentElement.children).filter(e => e.tagName === el.tagName);
        if (siblings.length > 1) {
            const index = siblings.indexOf(el) + 1;
            part += `:nth-of-type(${index})`;
        }
        parts.unshift(part);
        el = el.parentElement;
        if(el.tagName.toLowerCase() === 'body') break;
    }
    return parts.join(' > ');
}


chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (chrome.runtime.lastError || !chrome.runtime?.id) { return; }
    if (request.type === 'startElementSelection') {
        startElementSelector();
    }
    return true;
});

if (chrome.runtime?.id) {
    applyRules();
    const observer = new MutationObserver(() => {
        if (chrome.runtime?.id) {
            applyRules();
        } else {
            observer.disconnect();
        }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
}

chrome.storage.onChanged.addListener((changes, namespace) => {
    if (chrome.runtime.lastError || !chrome.runtime?.id) { return; }
    if (changes.rules) {
        applyRules();
    }
});
