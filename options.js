document.addEventListener('DOMContentLoaded', () => {
  const rulesTableBody = document.querySelector('#rulesTable tbody');
  const addForm = document.getElementById('addRuleForm');
  const newTagInput = document.getElementById('newTag');
  const newSiteInput = document.getElementById('newSite');
  const newSelectorInput = document.getElementById('newSelector');
  const exportButton = document.getElementById('exportButton');
  const importButton = document.getElementById('importButton');
  const importFileInput = document.getElementById('importFile');
  const selectElementButton = document.getElementById('selectElementButton');

  const groupModeToggle = document.getElementById('groupModeToggle');
  const sortBySelect = document.getElementById('sortBy');
  const filterByTagSelect = document.getElementById('filterByTag');
  const bulkEnableBtn = document.getElementById('bulkEnable');
  const bulkDisableBtn = document.getElementById('bulkDisable');
  const bulkLockBtn = document.getElementById('bulkLock');
  const bulkUnlockBtn = document.getElementById('bulkUnlock');
  const bulkDeleteBtn = document.getElementById('bulkDelete');

  let rules = [];
  let groupMode = false;
  let currentSort = 'default';
  let currentTagFilter = '';

  function autoAssignTag(site) {
    if (site.includes('console.aws.amazon.com')) return 'AWS';
    if (site.includes('console.cloud.google.com')) return 'Google Cloud';
    if (site.includes('datadoghq.com')) return 'Datadog';
    return 'Other';
  }

  function updateTagFilter() {
    const tags = [...new Set(rules.map(rule => rule.tag || 'Other'))].sort((a, b) => a.localeCompare(b));
    filterByTagSelect.innerHTML = '<option value="">Filter: All Tags</option>';
    tags.forEach(tag => {
      const option = document.createElement('option');
      option.value = tag;
      option.textContent = `Filter: ${tag}`;
      filterByTagSelect.appendChild(option);
    });
  }

  function sortRules(rules, sortBy) {
    const sorted = [...rules];
    switch (sortBy) {
      case 'site':
        return sorted.sort((a, b) => a.site.localeCompare(b.site));
      case 'tag':
        return sorted.sort((a, b) => (a.tag || 'Other').localeCompare(b.tag || 'Other'));
      case 'enabled':
        return sorted.sort((a, b) => {
          if (a.enabled === b.enabled) return 0;
          return a.enabled ? -1 : 1;
        });
      default:
        return sorted;
    }
  }

  function filterRules(rules, tagFilter) {
    if (!tagFilter) return rules;
    return rules.filter(rule => (rule.tag || 'Other') === tagFilter);
  }

  function renderTable() {
    let displayRules = sortRules(rules, currentSort);
    displayRules = filterRules(displayRules, currentTagFilter);

    rulesTableBody.innerHTML = '';

    if (groupMode && !currentTagFilter) {
      const groupedRules = {};
      displayRules.forEach(rule => {
        const tag = rule.tag || 'Other';
        if (!groupedRules[tag]) groupedRules[tag] = [];
        groupedRules[tag].push(rule);
      });

      Object.keys(groupedRules).sort((a, b) => a.localeCompare(b)).forEach(tag => {
        const headerRow = document.createElement('tr');
        headerRow.className = 'bg-gray-600';
        headerRow.innerHTML = `
          <td colspan="7" class="p-3 font-bold text-lg">
            <div class="flex items-center justify-between">
              <span>📁 ${tag} (${groupedRules[tag].length} rules)</span>
              <div class="space-x-2">
                <button class="tag-enable-all bg-green-600 hover:bg-green-500 text-white font-bold py-1 px-2 rounded text-xs" data-tag="${tag}">Enable All</button>
                <button class="tag-disable-all bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-1 px-2 rounded text-xs" data-tag="${tag}">Disable All</button>
                <button class="tag-delete-all bg-red-600 hover:bg-red-500 text-white font-bold py-1 px-2 rounded text-xs" data-tag="${tag}">Delete All</button>
              </div>
            </div>
          </td>
        `;
        rulesTableBody.appendChild(headerRow);

        groupedRules[tag].forEach((rule, index) => {
          const globalIndex = rules.indexOf(rule);
          const row = createRuleRow(rule, globalIndex);
          rulesTableBody.appendChild(row);
        });
      });
    } else {
      displayRules.forEach(rule => {
        const globalIndex = rules.indexOf(rule);
        const row = createRuleRow(rule, globalIndex);
        rulesTableBody.appendChild(row);
      });
    }
  }

  function createRuleRow(rule, index) {
    const row = document.createElement('tr');
    row.className = 'hover:bg-gray-800';

    const lockIcon = rule.locked ? '🔒' : '🔓';
    const lockClass = rule.locked ? 'text-red-400' : 'text-gray-400';

    row.innerHTML = `
      <td class="p-3">
        <input type="checkbox" class="enabled-checkbox h-5 w-5 bg-gray-700 border-gray-600 rounded text-indigo-500 focus:ring-indigo-500" data-index="${index}" ${rule.enabled ? 'checked' : ''}>
      </td>
      <td class="p-3">
        <input type="text" class="tag-input bg-gray-700 border border-gray-600 rounded px-2 py-1 text-xs w-20 focus:outline-none focus:ring-1 focus:ring-indigo-500" data-index="${index}" value="${rule.tag || ''}" placeholder="Tag">
      </td>
      <td class="p-3 font-mono text-xs break-all">${rule.site}</td>
      <td class="p-3 font-mono text-xs break-all" title="${rule.selector}">${rule.selector.length > 10 ? rule.selector.substring(0, 10) + '...' : rule.selector}</td>
      <td class="p-3">
        <select class="action-select bg-gray-700 border border-gray-600 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500" data-index="${index}">
          <option value="hide" ${rule.action === 'hide' ? 'selected' : ''}>Hide</option>
          <option value="mosaic" ${rule.action === 'mosaic' ? 'selected' : ''}>Mosaic</option>
        </select>
      </td>
      <td class="p-3">
        <button class="lock-button ${lockClass} hover:text-white font-bold py-1 px-2 rounded text-sm" data-index="${index}" title="${rule.locked ? 'Unlock' : 'Lock'}">${lockIcon}</button>
      </td>
      <td class="p-3">
        <button class="delete-button bg-red-600 hover:bg-red-500 text-white font-bold py-1 px-3 rounded-md text-xs ${rule.locked ? 'opacity-50 cursor-not-allowed' : ''}" data-index="${index}" ${rule.locked ? 'disabled' : ''}>Delete</button>
      </td>
    `;
    return row;
  }

  function saveRules() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ rules }, () => {
        if (document.body.contains(rulesTableBody)) {
          updateTagFilter();
          renderTable();
        }
      });
    } else {
      console.warn('Chrome extension APIs not available. Changes will not be persisted.');
      if (document.body.contains(rulesTableBody)) {
        updateTagFilter();
        renderTable();
      }
    }
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({
      rules: [
        { site: '*://*.console.aws.amazon.com/*', selector: '[data-testid="aws-my-account-details"]', enabled: true, action: 'mosaic', tag: 'AWS', locked: false },
        { site: '*://console.cloud.google.com/*', selector: 'div.p6n-project-info-project-id', enabled: true, action: 'hide', tag: 'Google Cloud', locked: false },
        { site: '*://console.cloud.google.com/*', selector: 'span.p6n-project-info-project-number', enabled: true, action: 'hide', tag: 'Google Cloud', locked: false }
      ]
    }, (data) => {
      rules = data.rules.map(rule => ({
        ...rule,
        tag: rule.tag || autoAssignTag(rule.site),
        locked: rule.locked !== undefined ? rule.locked : false
      }));
      updateTagFilter();
      renderTable();
    });
  } else {
    // Chrome拡張機能環境でない場合のデフォルトデータ
    console.warn('Chrome extension APIs not available. Using default data for testing.');
    rules = [
      { site: '*://*.console.aws.amazon.com/*', selector: '[data-testid="aws-my-account-details"]', enabled: true, action: 'mosaic', tag: 'AWS', locked: false },
      { site: '*://console.cloud.google.com/*', selector: 'div.p6n-project-info-project-id', enabled: true, action: 'hide', tag: 'Google Cloud', locked: false },
      { site: '*://console.cloud.google.com/*', selector: 'span.p6n-project-info-project-number', enabled: true, action: 'hide', tag: 'Google Cloud', locked: false }
    ].map(rule => ({
      ...rule,
      tag: rule.tag || autoAssignTag(rule.site),
      locked: rule.locked !== undefined ? rule.locked : false
    }));
    updateTagFilter();
    renderTable();
  }

  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const tag = newTagInput.value.trim() || autoAssignTag(newSiteInput.value);
    rules.push({
      site: newSiteInput.value,
      selector: newSelectorInput.value,
      enabled: true,
      action: 'hide',
      tag: tag,
      locked: false
    });
    addForm.reset();
    saveRules();
  });

  groupModeToggle.addEventListener('click', () => {
    groupMode = !groupMode;
    groupModeToggle.textContent = `Group Mode: ${groupMode ? 'ON' : 'OFF'}`;
    groupModeToggle.className = groupMode
      ? 'bg-purple-500 hover:bg-purple-400 text-white font-bold py-1 px-3 rounded-md text-sm transition-colors duration-200'
      : 'bg-purple-600 hover:bg-purple-500 text-white font-bold py-1 px-3 rounded-md text-sm transition-colors duration-200';
    renderTable();
  });

  sortBySelect.addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderTable();
  });

  filterByTagSelect.addEventListener('change', (e) => {
    currentTagFilter = e.target.value;
    renderTable();
  });

  bulkEnableBtn.addEventListener('click', () => {
    const targetRules = currentTagFilter ?
      rules.filter(rule => (rule.tag || 'Other') === currentTagFilter) :
      rules;
    targetRules.forEach(rule => {
      rule.enabled = true;
    });
    saveRules();
  });

  bulkDisableBtn.addEventListener('click', () => {
    const targetRules = currentTagFilter ?
      rules.filter(rule => (rule.tag || 'Other') === currentTagFilter) :
      rules;
    targetRules.forEach(rule => {
      rule.enabled = false;
    });
    saveRules();
  });

  bulkLockBtn.addEventListener('click', () => {
    const targetRules = currentTagFilter ?
      rules.filter(rule => (rule.tag || 'Other') === currentTagFilter) :
      rules;
    targetRules.forEach(rule => {
      rule.locked = true;
    });
    saveRules();
  });

  bulkUnlockBtn.addEventListener('click', () => {
    const targetRules = currentTagFilter ?
      rules.filter(rule => (rule.tag || 'Other') === currentTagFilter) :
      rules;
    targetRules.forEach(rule => {
      rule.locked = false;
    });
    saveRules();
  });

  bulkDeleteBtn.addEventListener('click', () => {
    const confirmMessage = currentTagFilter ?
      `Delete all rules with tag "${currentTagFilter}"?` :
      'Delete all rules?';

    if (confirm(confirmMessage)) {
      if (currentTagFilter) {
        rules = rules.filter(rule => {
          const ruleTag = rule.tag || 'Other';
          return ruleTag !== currentTagFilter || rule.locked;
        });
      } else {
        rules = rules.filter(rule => rule.locked);
      }
      saveRules();
    }
  });

  rulesTableBody.addEventListener('change', (e) => {
    const index = e.target.dataset.index;
    if (e.target.classList.contains('enabled-checkbox')) {
      rules[index].enabled = e.target.checked;
      saveRules();
    }
    if (e.target.classList.contains('action-select')) {
      rules[index].action = e.target.value;
      saveRules();
    }
    if (e.target.classList.contains('tag-input')) {
      rules[index].tag = e.target.value.trim() || 'Other';
      saveRules();
    }
  });

  rulesTableBody.addEventListener('click', (e) => {
    const index = e.target.dataset.index;

    if (e.target.classList.contains('delete-button') && !rules[index].locked) {
      rules.splice(index, 1);
      saveRules();
    }

    if (e.target.classList.contains('lock-button')) {
      rules[index].locked = !rules[index].locked;
      saveRules();
    }

    if (e.target.classList.contains('tag-enable-all')) {
      const tag = e.target.dataset.tag;
      rules.forEach(rule => {
        if ((rule.tag || 'Other') === tag) {
          rule.enabled = true;
        }
      });
      saveRules();
    }

    if (e.target.classList.contains('tag-disable-all')) {
      const tag = e.target.dataset.tag;
      rules.forEach(rule => {
        if ((rule.tag || 'Other') === tag) {
          rule.enabled = false;
        }
      });
      saveRules();
    }

    if (e.target.classList.contains('tag-delete-all')) {
      const tag = e.target.dataset.tag;
      if (confirm(`Delete all rules with tag "${tag}"?`)) {
        rules = rules.filter(rule => {
          const ruleTag = rule.tag || 'Other';
          return ruleTag !== tag || rule.locked;
        });
        saveRules();
      }
    }
  });

  exportButton.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(rules, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'id-hider-pro-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  importButton.addEventListener('click', () => {
    importFileInput.click();
  });

  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importedRules = JSON.parse(event.target.result);
        if (Array.isArray(importedRules)) {
          rules = importedRules.map(rule => ({
            ...rule,
            tag: rule.tag || autoAssignTag(rule.site),
            locked: rule.locked || false
          }));
          saveRules();
          alert('Settings imported successfully!');
        } else {
          alert('Invalid file format.');
        }
      } catch (error) {
        console.error(`ID Hider Pro: Error importing settings`, error);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  selectElementButton.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'startElementSelection' });
        window.close();
      });
    } else {
      alert('この機能はChrome拡張機能環境でのみ利用可能です。');
    }
  });
});
