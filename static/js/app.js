document.addEventListener('DOMContentLoaded', () => {
    // State Management
    let releaseNotesData = [];
    let currentFilter = 'all';
    let searchQuery = '';
    let selectedUpdates = new Set(); // Stores composite key: "date-index"

    // DOM Elements
    const timelineItems = document.getElementById('timeline-items');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const emptyState = document.getElementById('empty-state');
    const refreshBtn = document.getElementById('refresh-btn');
    const retryBtn = document.getElementById('retry-btn');
    const lastFetchedTime = document.getElementById('last-fetched-time');
    
    // Search & Toolbar Elements
    const searchInput = document.getElementById('search-input');
    const clearSearch = document.getElementById('clear-search');
    const selectionStatusBar = document.getElementById('selection-status');
    const selectedCountNum = document.getElementById('selected-count-num');
    const deselectAllBtn = document.getElementById('deselect-all-btn');
    const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
    
    // Filters
    const filterButtons = document.querySelectorAll('.filter-btn');
    const counts = {
        all: document.getElementById('count-all'),
        feature: document.getElementById('count-feature'),
        change: document.getElementById('count-change'),
        issue: document.getElementById('count-issue'),
        breaking: document.getElementById('count-breaking'),
        announcement: document.getElementById('count-announcement')
    };

    // Stats
    const statTotalDays = document.getElementById('stat-total-days');
    const statTotalUpdates = document.getElementById('stat-total-updates');

    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCount = document.getElementById('char-count');
    const tweetPreview = document.getElementById('tweet-preview');
    const closeModal = document.getElementById('close-modal');
    const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
    const confirmTweetBtn = document.getElementById('confirm-tweet-btn');

    // Utility: Strip HTML tags to get plain text
    function stripHtml(html) {
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = html;
        return tempDiv.textContent || tempDiv.innerText || "";
    }

    // Utility: Format Date for Display
    function formatTime(isoString) {
        if (!isoString) return 'Never';
        const date = new Date(isoString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + 
               date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    }

    // Fetch Release Notes
    async function fetchReleaseNotes(forceRefresh = false) {
        showState('loading');
        selectedUpdates.clear();
        updateSelectionBar();
        
        const spinner = refreshBtn.querySelector('.spinner-icon');
        if (spinner) spinner.classList.add('spinning');
        refreshBtn.disabled = true;

        try {
            const response = await fetch(`/api/release-notes${forceRefresh ? '?refresh=true' : ''}`);
            const result = await response.json();
            
            if (result.success) {
                releaseNotesData = result.data;
                lastFetchedTime.textContent = `Last synced: ${formatTime(result.last_fetched)}`;
                
                calculateStatistics();
                renderTimeline();
            } else {
                throw new Error(result.error || 'Failed to retrieve release notes.');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            errorMessage.textContent = error.message;
            showState('error');
        } finally {
            if (spinner) spinner.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }

    // Show different UI states
    function showState(state) {
        loadingState.style.display = state === 'loading' ? 'flex' : 'none';
        errorState.style.display = state === 'error' ? 'flex' : 'none';
        emptyState.style.display = state === 'empty' ? 'flex' : 'none';
        timelineItems.style.display = state === 'data' ? 'block' : 'none';
    }

    // Statistics Calculation
    function calculateStatistics() {
        let totalItems = 0;
        const typeCounts = { Feature: 0, Change: 0, Issue: 0, Breaking: 0, Announcement: 0 };

        releaseNotesData.forEach(day => {
            day.updates.forEach(update => {
                totalItems++;
                const type = update.type;
                if (typeCounts[type] !== undefined) {
                    typeCounts[type]++;
                }
            });
        });

        // Set sidebar badge counts
        if (counts.all) counts.all.textContent = totalItems;
        if (counts.feature) counts.feature.textContent = typeCounts.Feature;
        if (counts.change) counts.change.textContent = typeCounts.Change;
        if (counts.issue) counts.issue.textContent = typeCounts.Issue;
        if (counts.breaking) counts.breaking.textContent = typeCounts.Breaking;
        if (counts.announcement) counts.announcement.textContent = typeCounts.Announcement;

        // Set general stats
        if (statTotalDays) statTotalDays.textContent = releaseNotesData.length;
        if (statTotalUpdates) statTotalUpdates.textContent = totalItems;
    }

    // Filter and Search logic
    function getFilteredData() {
        const query = searchQuery.toLowerCase().trim();
        
        return releaseNotesData.map(day => {
            // Filter updates within the day
            const filteredUpdates = day.updates.filter(update => {
                const matchesFilter = currentFilter === 'all' || update.type.toLowerCase() === currentFilter.toLowerCase();
                const matchesSearch = !query || 
                                      update.type.toLowerCase().includes(query) || 
                                      stripHtml(update.content_html).toLowerCase().includes(query) ||
                                      day.date.toLowerCase().includes(query);
                return matchesFilter && matchesSearch;
            });

            return {
                ...day,
                updates: filteredUpdates
            };
        }).filter(day => day.updates.length > 0); // Only keep days with matching updates
    }

    // Render Timeline
    function renderTimeline() {
        const filteredData = getFilteredData();
        timelineItems.innerHTML = '';

        if (filteredData.length === 0) {
            showState('empty');
            return;
        }

        showState('data');

        filteredData.forEach((day, dayIndex) => {
            const dayGroup = document.createElement('div');
            dayGroup.className = 'timeline-day-group';

            // Header for the date
            const dateHeader = document.createElement('div');
            dateHeader.className = 'timeline-date-header';
            
            const marker = document.createElement('div');
            marker.className = 'timeline-date-marker';
            
            const dateTitle = document.createElement('div');
            dateTitle.className = 'timeline-date-title';
            dateTitle.textContent = day.date;

            dateHeader.appendChild(marker);
            dateHeader.appendChild(dateTitle);
            dayGroup.appendChild(dateHeader);

            // Render cards for each update on this date
            day.updates.forEach((update, updateIndex) => {
                const cardKey = `${day.date}||${update.type}||${updateIndex}`;
                const isSelected = selectedUpdates.has(cardKey);
                
                const card = document.createElement('div');
                card.className = `update-card ${isSelected ? 'selected-card' : ''}`;
                card.dataset.key = cardKey;

                // Strip and clean update text for sharing
                const plainText = stripHtml(update.content_html);

                // Build HTML
                card.innerHTML = `
                    <div class="card-header">
                        <div class="card-header-left">
                            <input type="checkbox" class="card-checkbox" ${isSelected ? 'checked' : ''} data-key="${cardKey}">
                            <span class="type-badge ${update.type.toLowerCase()}">${update.type}</span>
                        </div>
                        <div class="card-actions">
                            <button class="card-action-btn copy-btn" title="Copy Content">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                                </svg>
                            </button>
                            <button class="card-action-btn tweet-btn tweet-btn-hover" title="Tweet this update">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                    <div class="card-content">
                        ${update.content_html}
                    </div>
                `;

                // Add checkbox change handler
                const checkbox = card.querySelector('.card-checkbox');
                checkbox.addEventListener('change', (e) => {
                    toggleSelectCard(cardKey, e.target.checked);
                });

                // Add single card copy handler
                card.querySelector('.copy-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(`[BigQuery Update - ${day.date}] (${update.type})\n${plainText}`);
                    showToast('Copied to clipboard!');
                });

                // Add single card tweet handler
                card.querySelector('.tweet-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    openTweetComposer([{
                        date: day.date,
                        type: update.type,
                        text: plainText
                    }]);
                });

                dayGroup.appendChild(card);
            });

            timelineItems.appendChild(dayGroup);
        });
    }

    // Toggle card selection
    function toggleSelectCard(key, isChecked) {
        if (isChecked) {
            selectedUpdates.add(key);
        } else {
            selectedUpdates.delete(key);
        }
        
        // Update Card Visual State
        const card = document.querySelector(`.update-card[data-key="${key.replace(/\|/g, '\\|').replace(/\s/g, '\\ ')}"]`);
        if (card) {
            if (isChecked) {
                card.classList.add('selected-card');
            } else {
                card.classList.remove('selected-card');
            }
        }
        
        updateSelectionBar();
    }

    // Update Selection Status Bar
    function updateSelectionBar() {
        const count = selectedUpdates.size;
        if (count > 0) {
            selectedCountNum.textContent = count;
            selectionStatusBar.style.display = 'flex';
        } else {
            selectionStatusBar.style.display = 'none';
        }
    }

    // Collect data of selected updates
    function getSelectedUpdatesData() {
        const list = [];
        selectedUpdates.forEach(key => {
            // Parse key back: "date||type||index"
            const parts = key.split('||');
            const date = parts[0];
            const type = parts[1];
            const idx = parseInt(parts[2]);
            
            // Find corresponding entry in releaseNotesData
            const day = releaseNotesData.find(d => d.date === date);
            if (day) {
                // To support search filtering, we must match correctly.
                // In actual data, indexes might be different. Let's find by type + content match.
                const match = day.updates.find((u, i) => u.type === type && i === idx);
                if (match) {
                    list.push({
                        date: day.date,
                        type: match.type,
                        text: stripHtml(match.content_html)
                    });
                }
            }
        });
        return list;
    }

    // Open Tweet Composer Modal
    function openTweetComposer(items) {
        let text = '';
        
        if (items.length === 1) {
            const item = items[0];
            let cleanText = item.text.replace(/\s+/g, ' ').trim();
            // Truncate to leave room for header/hashtags
            const maxSnippetLen = 180;
            if (cleanText.length > maxSnippetLen) {
                cleanText = cleanText.substring(0, maxSnippetLen) + '...';
            }
            text = `📢 BigQuery ${item.type} (${item.date}):\n\n"${cleanText}"\n\n#BigQuery #GoogleCloud`;
        } else {
            // Multi-tweet compilation
            text = `📢 BigQuery Release Updates:\n`;
            items.forEach(item => {
                let cleanText = item.text.replace(/\s+/g, ' ').trim();
                const maxSnippetLen = 60;
                if (cleanText.length > maxSnippetLen) {
                    cleanText = cleanText.substring(0, maxSnippetLen) + '...';
                }
                text += `\n• [${item.type}] ${cleanText}`;
            });
            text += `\n\n#BigQuery #GoogleCloud`;
        }

        tweetTextarea.value = text;
        updateCharCounter();
        
        // Show Modal
        tweetModal.style.display = 'flex';
        tweetTextarea.focus();
    }

    // Update Tweet Counter and Preview
    function updateCharCounter() {
        const len = tweetTextarea.value.length;
        charCount.textContent = `${len} / 280`;
        
        // Counter colors
        charCount.classList.remove('warning', 'error');
        if (len > 280) {
            charCount.classList.add('error');
            confirmTweetBtn.disabled = true;
        } else if (len > 250) {
            charCount.classList.add('warning');
            confirmTweetBtn.disabled = false;
        } else {
            confirmTweetBtn.disabled = false;
        }

        // Render Preview (convert newlines to br, urls to blue, etc.)
        let previewHtml = tweetTextarea.value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\n/g, '<br>')
            .replace(/(#[a-zA-Z0-9_]+)/g, '<span style="color: #1DA1F2;">$1</span>')
            .replace(/(https?:\/\/[^\s]+)/g, '<span style="color: #1DA1F2;">$1</span>');
            
        tweetPreview.innerHTML = previewHtml || '<span style="color: var(--text-muted); font-style: italic;">Start typing to see preview...</span>';
    }

    // Action Toast Notifications
    function showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.style.cssText = `
            position: fixed;
            bottom: 24px;
            right: 24px;
            background-color: var(--bg-card);
            border: 1px solid var(--accent-blue);
            color: var(--text-primary);
            padding: 12px 24px;
            border-radius: var(--radius-sm);
            box-shadow: var(--shadow-lg);
            z-index: 1000;
            font-size: 0.9rem;
            font-weight: 500;
            display: flex;
            align-items: center;
            gap: 8px;
            animation: slideIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), fadeOut 0.3s 2.7s forwards;
        `;
        toast.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#10B981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
            </svg>
            <span>${message}</span>
        `;
        document.body.appendChild(toast);
        
        // Remove toast from DOM after animation completes
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    /* --- Event Listeners --- */

    // Refresh Release Notes
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));

    // Deselect all cards
    deselectAllBtn.addEventListener('click', () => {
        const checkboxes = document.querySelectorAll('.card-checkbox');
        checkboxes.forEach(cb => {
            cb.checked = false;
        });
        selectedUpdates.clear();
        document.querySelectorAll('.update-card').forEach(c => c.classList.remove('selected-card'));
        updateSelectionBar();
    });

    // Tweet multiple selected updates
    tweetSelectedBtn.addEventListener('click', () => {
        const items = getSelectedUpdatesData();
        if (items.length > 0) {
            openTweetComposer(items);
        }
    });

    // Close Modal
    closeModal.addEventListener('click', () => {
        tweetModal.style.display = 'none';
    });
    cancelTweetBtn.addEventListener('click', () => {
        tweetModal.style.display = 'none';
    });
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) tweetModal.style.display = 'none';
    });

    // Update tweet characters counter in real-time
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Confirm Tweet and Open Twitter
    confirmTweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        tweetModal.style.display = 'none';
    });

    // Search Input Handler
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        clearSearch.style.display = searchQuery ? 'block' : 'none';
        renderTimeline();
    });

    // Clear Search Field
    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearch.style.display = 'none';
        renderTimeline();
    });

    // Filter Buttons Handler
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderTimeline();
        });
    });

    // Add extra animations for custom toast
    const styleSheet = document.createElement("style");
    styleSheet.innerText = `
        @keyframes slideIn {
            from { transform: translateY(20px) scale(0.9); opacity: 0; }
            to { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes fadeOut {
            from { opacity: 1; }
            to { opacity: 0; }
        }
    `;
    document.head.appendChild(styleSheet);

    // Init App
    fetchReleaseNotes(false);
});
