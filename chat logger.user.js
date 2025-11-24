// ==UserScript==
// @name         Harmony Chat Logger - Universal Version (V5-V10)
// @namespace    http://tampermonkey.net/
// @version      2.2
// @description  Logs Q&A and Full Feedback ID for all Harmony versions
// @match        https://gamma.console.harmony.a2z.com/bc-rag-simulator/v6_4
// @match        https://beta.console.harmony.a2z.com/bc-rag-simulator/v6_4
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

(function() {
    'use strict';

    let conversations = [];

    async function loadStoredConversations() {
        const saved = await GM_getValue('chat_conversations', '[]');
        try {
            conversations = JSON.parse(saved);
        } catch (e) {
            conversations = [];
        }
    }

    async function saveConversations() {
        await GM_setValue('chat_conversations', JSON.stringify(conversations));
    }

    function csvEscape(text) {
        if (!text) return '""';
        return `"${text.replace(/\r?\n|\r/g, ' ').replace(/"/g, '""').replace(/\s+/g, ' ').trim()}"`;
    }

    function cleanFeedbackId(feedbackId) {
        return feedbackId.replace('Feedback ID:', '').trim();
    }

    function downloadCSV() {
        console.log('Download initiated...');
        console.log('Number of conversations:', conversations.length);

        if (conversations.length === 0) {
            alert('No conversations found to download.');
            return;
        }

        try {
            let csv = 'Question,Response,Feedback ID,Timestamp\n';

            conversations.forEach((conv, index) => {
                const cleanedFeedbackId = cleanFeedbackId(conv.feedbackId || '');
                const row = `${csvEscape(conv.question)},${csvEscape(conv.response)},${csvEscape(cleanedFeedbackId)},${csvEscape(conv.timestamp || '')}`;
                csv += row + '\n';
                console.log(`Processing row ${index + 1}:`, row);
            });

            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const downloadLink = document.createElement('a');
            const fileName = `chat_log_${new Date().toISOString().split('T')[0]}.csv`;

            downloadLink.href = url;
            downloadLink.download = fileName;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            URL.revokeObjectURL(url);

            console.log('Download completed successfully');
        } catch (error) {
            console.error('Error during download:', error);
            alert('Error during download. Check console for details.');
        }
    }

    function createDownloadButton() {
        const existingButton = document.getElementById('harmony-chat-log-btn');
        if (existingButton) {
            existingButton.remove();
        }

        const button = document.createElement('button');
        button.id = 'harmony-chat-log-btn';
        button.innerHTML = '⬇️';
        button.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            width: 40px;
            height: 40px;
            background-color: black;
            color: white;
            border: none;
            border-radius: 50%;
            cursor: pointer;
            font-size: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999999;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            padding: 0;
            margin: 0;
            transition: transform 0.2s ease;
        `;

        button.onmouseover = () => button.style.transform = 'scale(1.1)';
        button.onmouseout = () => button.style.transform = 'scale(1)';
        button.onclick = downloadCSV;

        document.body.appendChild(button);
        console.log('Download button created');
    }

    function getFeedbackId() {
        const selectors = [
            '[class*="-feedback-id"]',
            '[class*="FeedbackId"]',
            '[data-testid*="feedback-id"]',
            '.feedback-id'
        ];

        for (let v = 5; v <= 10; v++) {
            selectors.push(`.V${v}-feedback-id`);
            for (let sub = 0; sub <= 9; sub++) {
                selectors.push(`.V${v}_${sub}-feedback-id`);
            }
        }

        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element) {
                const feedbackId = element.textContent.trim();
                console.log('Found Feedback ID:', feedbackId);
                return feedbackId;
            }
        }
        return '';
    }

    function findMessageList() {
        const selectors = [
            '[id*="messageList"]',
            '[class*="-message-list"]',
            '[class*="MessageList"]',
            '.message-list',
            '.chat-messages',
            '.conversation-container'
        ];

        for (let v = 5; v <= 10; v++) {
            selectors.push(`.V${v}-message-list`);
            for (let sub = 0; sub <= 9; sub++) {
                selectors.push(`.V${v}_${sub}-message-list`);
            }
        }

        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element) return element;
        }
        return null;
    }

    function captureConversationAfterSubmit() {
        const messageList = findMessageList();
        if (!messageList) return;

        const messages = Array.from(messageList.querySelectorAll('div')).filter(div => {
            const text = div.textContent.trim();
            return text && !div.querySelector('textarea') &&
                text !== 'Send' &&
                text !== 'Submit' &&
                !text.includes('Latency Metrics') &&
                !text.includes('Reset Count') &&
                !text.includes('Questions:') &&
                !text.includes('Feedback ID:');
        });

        if (messages.length < 2) return;

        const lastIndex = messages.length - 1;
        const response = messages[lastIndex].textContent.trim();
        const question = messages[lastIndex - 1].textContent.trim();
        const feedbackId = getFeedbackId();

        if (!question || !response) return;

        const alreadyExists = conversations.some(conv =>
            conv.question === question && conv.response === response
        );

        if (!alreadyExists) {
            const newConversation = {
                question,
                response,
                feedbackId,
                timestamp: new Date().toISOString()
            };
            conversations.push(newConversation);
            saveConversations();
            console.log('New conversation saved:', newConversation);
        }
    }

    function findSubmitButton() {
        const selectors = [
            'button[type="submit"]',
            'input[type="submit"]',
            'button#submitButton',
            '[class*="-submit-button"]',
            '[class*="SubmitButton"]',
            'button:contains("Submit")',
            'button:contains("Send")'
        ];

        for (let v = 5; v <= 10; v++) {
            selectors.push(`.V${v}-submit-button`);
            for (let sub = 0; sub <= 9; sub++) {
                selectors.push(`.V${v}_${sub}-submit-button`);
            }
        }

        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element) return element;
        }
        return null;
    }

    function resetConversationsIfNewDay() {
        const lastResetDate = GM_getValue('last_reset_date');
        const today = new Date().toISOString().split('T')[0];
        if (lastResetDate !== today) {
            conversations = [];
            GM_setValue('chat_conversations', '[]');
            GM_setValue('last_reset_date', today);
            console.log('Conversations reset for new day');
        }
    }

    async function initialize() {
        console.log('Initializing chat logger...');
        await loadStoredConversations();
        resetConversationsIfNewDay();
        createDownloadButton();

        const observer = new MutationObserver(() => {
            const submitBtn = findSubmitButton();
            if (submitBtn && !submitBtn.dataset.loggerInitialized) {
                submitBtn.dataset.loggerInitialized = 'true';
                submitBtn.addEventListener('click', () => {
                    setTimeout(captureConversationAfterSubmit, 2000);
                });
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true
        });

        setInterval(() => {
            if (!document.getElementById('harmony-chat-log-btn')) {
                createDownloadButton();
            }
        }, 2000);

        console.log('Chat logger initialized with', conversations.length, 'stored conversations');
    }

    // Start the script
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
})();
