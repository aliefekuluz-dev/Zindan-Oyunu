const AD_CONFIG = {
    chatAdHtml: "",
    winAdHtml: ""
};

const adChatCard = document.getElementById('ad-chat-card');
const adChatSlot = document.getElementById('ad-chat-slot');
const adWinSlot = document.getElementById('ad-win-slot');
const adCloseBtn = document.getElementById('ad-close-btn');

if (AD_CONFIG.chatAdHtml) {
    adChatSlot.innerHTML = AD_CONFIG.chatAdHtml;
}
if (AD_CONFIG.winAdHtml) {
    adWinSlot.innerHTML = AD_CONFIG.winAdHtml;
}

if (adCloseBtn && adChatCard) {
    adCloseBtn.addEventListener('click', () => {
        adChatCard.style.display = 'none';
    });
}
