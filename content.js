// Graph SVG Icon
const graphIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="gray" xmlns="http://www.w3.org/2000/svg"><path d="M4 20H22V22H2V2H4V20ZM8 18H6V10H8V18ZM14 18H12V4H14V18ZM20 18H18V8H20V18Z"></path></svg><span style="font-size:10px; color:gray; margin-left:2px;">?</span>`;

let searchBox = null;
let aseContainer = null;
let typingTimer;
const doneTypingInterval = 300;

function init() {
    searchBox = document.getElementById('twotabsearchtextbox');
    if (!searchBox) return;

    // Force off native autocomplete just in case
    searchBox.setAttribute('autocomplete', 'off');

    buildUI();

    searchBox.addEventListener('input', () => {
        clearTimeout(typingTimer);
        const query = searchBox.value.trim();
        if (query.length > 0) {
            typingTimer = setTimeout(() => fetchAndPopulate(query), doneTypingInterval);
        } else {
            aseContainer.style.display = 'none';
        }
    });

    searchBox.addEventListener('focus', () => {
        if (searchBox.value.trim().length > 0) {
            updatePosition();
            aseContainer.style.display = 'block';
        }
    });

    // Handle clicks outside the search box or container
    document.addEventListener('click', (e) => {
        if (!searchBox.contains(e.target) && !aseContainer.contains(e.target)) {
            aseContainer.style.display = 'none';
        }
    });

    // Update position on scroll or resize so it stays glued to the search bar
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition);
}

function buildUI() {
    aseContainer = document.createElement('div');
    aseContainer.id = 'ase-custom-container';

    aseContainer.innerHTML = `
        <div class="ase-columns">
            <div class="ase-col main-col" id="ase-main-list"></div>
            <div class="ase-col ext-col">
                <div class="ase-group-header green">Keywords After</div>
                <div id="ase-after-list" class="ase-list-group"></div>
                <div class="ase-group-header gray">Other</div>
                <div id="ase-other-list" class="ase-list-group"></div>
            </div>
            <div class="ase-col empty-col"></div>
        </div>
        <div class="ase-footer">
            <div class="ase-footer-left">
                <span>ASE v2.1.50</span>
                <span style="margin: 0 10px;">⚙️</span>
                <button id="ase-download-btn">📥 Download Keywords!</button>
            </div>
            <div class="ase-footer-right">
                <span style="margin-left: 15px; color: #888;">💡 Tip: Try pressing the up and down arrow keys to get other suggestions!</span>
            </div>
        </div>
    `;

    // APPEND TO DOCUMENT BODY (This fixes the overlapping / behind-widgets issue entirely)
    document.body.appendChild(aseContainer);

    document.getElementById('ase-download-btn').addEventListener('click', downloadCSV);
}

function updatePosition() {
    if (!searchBox || aseContainer.style.display === 'none') return;

    // We anchor it to the main search form wrapper
    const searchForm = document.getElementById('nav-search-bar-form') || searchBox.parentElement;
    const rect = searchForm.getBoundingClientRect();
    
    // Position absolute on the body
    aseContainer.style.top = `${rect.bottom + window.scrollY}px`;
    aseContainer.style.left = `${rect.left + window.scrollX}px`;
    
    // Match width dynamically based on layout, minimum 800px as set in CSS
    const formWidth = rect.width;
    if (formWidth > 800) {
        aseContainer.style.width = `${formWidth}px`;
    }
}

function fetchAndPopulate(query) {
    const req1 = new Promise(resolve => chrome.runtime.sendMessage({ action: 'fetchSuggestions', query: query }, resolve));
    // Fetch query with space to trigger extended suggestions
    const req2 = new Promise(resolve => chrome.runtime.sendMessage({ action: 'fetchSuggestions', query: query + ' ' }, resolve));

    Promise.all([req1, req2]).then(responses => {
        const baseData = responses[0].success ? responses[0].data : [];
        const spaceData = responses[1].success ? responses[1].data : [];

        processAndRender(query, baseData, spaceData);
    });
}

function processAndRender(query, baseData, spaceData) {
    const mainList = document.getElementById('ase-main-list');
    const afterList = document.getElementById('ase-after-list');
    const otherList = document.getElementById('ase-other-list');

    mainList.innerHTML = '';
    afterList.innerHTML = '';
    otherList.innerHTML = '';

    const baseValues = baseData.map(item => item.value);
    
    // Keywords After logic
    const afterValues = spaceData
        .map(item => item.value)
        .filter(val => !baseValues.includes(val) && val.startsWith(query.toLowerCase()));
    
    // Other logic
    const otherValues = spaceData
        .map(item => item.value)
        .filter(val => !baseValues.includes(val) && !afterValues.includes(val));

    renderItems(baseValues, mainList, true);
    renderItems(afterValues.slice(0, 5), afterList, false);
    renderItems(otherValues.slice(0, 5), otherList, false);

    updatePosition();
    aseContainer.style.display = 'block';
}

function renderItems(items, container, isMain) {
    items.forEach(text => {
        const div = document.createElement('div');
        div.className = 'ase-item';
        // Add the tiny magnifying glass icon to the main column
        const magGlass = isMain ? '<svg style="width:14px; margin-right:8px; fill:#555;" viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"></path></svg>' : '';
        
        div.innerHTML = `
            <span class="ase-item-text">
                ${magGlass} <b>${text}</b>
            </span>
            <span class="ase-item-icon">${graphIcon}</span>
        `;
        
        div.addEventListener('click', () => {
            searchBox.value = text;
            aseContainer.style.display = 'none';
            // Trigger Amazon search execution
            document.getElementById('nav-search-bar-form').submit();
        });
        
        container.appendChild(div);
    });
}

function downloadCSV() {
    let csvContent = "data:text/csv;charset=utf-8,Keyword\n";
    const items = document.querySelectorAll('.ase-item-text b');
    items.forEach(item => {
        csvContent += `"${item.innerText}"\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "amazon_keywords.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Initialize when the page is fully loaded
window.addEventListener('load', init);