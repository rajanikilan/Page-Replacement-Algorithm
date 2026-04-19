const pagesInput = document.getElementById('pages-input');
const framesInput = document.getElementById('frames-input');
const exampleBtn = document.getElementById('example-btn');
const randomBtn = document.getElementById('random-btn');
const runAllBtn = document.getElementById('run-all-btn');
const fifoBtn = document.getElementById('fifo-btn');
const lruBtn = document.getElementById('lru-btn');
const optimalBtn = document.getElementById('optimal-btn');
const resetBtn = document.getElementById('reset-btn');
const fifoResult = document.getElementById('fifo-result');
const lruResult = document.getElementById('lru-result');
const optimalResult = document.getElementById('optimal-result');
const errorMessage = document.getElementById('error-message');
const summary = document.getElementById('summary');
const summaryContent = document.getElementById('summary-content');
const chartContainer = document.getElementById('chart-container');

function parsePages(str) {
    return str.split(/[,\s]+/).map(s => parseInt(s.trim())).filter(n => !isNaN(n));
}

function validate(pages, frames) {
    if (pages.length === 0) return 'Page reference string cannot be empty';
    if (isNaN(frames) || frames < 1) return 'Number of frames must be at least 1';
    return null;
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
    setTimeout(() => {
        errorMessage.classList.remove('show');
    }, 3000);
}

function runAll() {
    let pages = parsePages(pagesInput.value);
    let frames = parseInt(framesInput.value);
    let error = validate(pages, frames);
    if (error) {
        showError(error);
        return;
    }
    fifoResult.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    lruResult.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    optimalResult.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    setTimeout(() => {
        let fifoRes = fifo(pages, frames);
        let lruRes = lru(pages, frames);
        let optimalRes = optimal(pages, frames);
        fifoResult.innerHTML = createTable(fifoRes.steps, fifoRes.faults, 'FIFO (First In, First Out): Replaces the oldest page in memory.');
        lruResult.innerHTML = createTable(lruRes.steps, lruRes.faults, 'LRU (Least Recently Used): Replaces the page that has not been used for the longest time.');
        optimalResult.innerHTML = createTable(optimalRes.steps, optimalRes.faults, 'Optimal: Replaces the page that will not be used for the longest time in the future.');
        fifoResult.classList.add('fade-in');
        lruResult.classList.add('fade-in');
        optimalResult.classList.add('fade-in');
        showSummary(fifoRes.faults, lruRes.faults, optimalRes.faults);
    }, 100);
}

function showSummary(fifoFaults, lruFaults, optimalFaults) {
    let maxFaults = Math.max(fifoFaults, lruFaults, optimalFaults);
    let minFaults = Math.min(fifoFaults, lruFaults, optimalFaults);
    let best = [];
    if (fifoFaults === minFaults) best.push('FIFO');
    if (lruFaults === minFaults) best.push('LRU');
    if (optimalFaults === minFaults) best.push('Optimal');
    summaryContent.innerHTML = `
        <div class="summary-item">
            <h3>🔄 FIFO</h3>
            <p>${fifoFaults} faults</p>
        </div>
        <div class="summary-item">
            <h3>🕒 LRU</h3>
            <p>${lruFaults} faults</p>
        </div>
        <div class="summary-item">
            <h3>⭐ Optimal</h3>
            <p>${optimalFaults} faults</p>
        </div>
        <div class="summary-item">
            <h3>🏆 Best</h3>
            <p>${best.join(', ')}</p>
        </div>
    `;
    chartContainer.innerHTML = `
        <div class="bar" style="height: ${(fifoFaults / maxFaults) * 150}px;"><div class="bar-label">${fifoFaults}</div></div>
        <div class="bar" style="height: ${(lruFaults / maxFaults) * 150}px;"><div class="bar-label">${lruFaults}</div></div>
        <div class="bar" style="height: ${(optimalFaults / maxFaults) * 150}px;"><div class="bar-label">${optimalFaults}</div></div>
    `;
    summary.style.display = 'block';
}

function createTable(steps, totalFaults, description) {
    let html = '<p>' + description + '</p><table><thead><tr><th>Page</th>';
    const numFrames = steps[0].frames.length;
    for (let i = 1; i <= numFrames; i++) {
        html += `<th>F${i}</th>`;
    }
    html += '<th>Status</th></tr></thead><tbody>';
    steps.forEach(step => {
        html += `<tr><td>${step.page}</td>`;
        step.frames.forEach(f => html += `<td>${f === -1 ? '-' : f}</td>`);
        html += `<td class="${step.status.toLowerCase()}">${step.status}</td></tr>`;
    });
    html += '</tbody></table>';
    html += `<div class="total-faults">Total Page Faults: ${totalFaults}</div>`;
    return html;
}

function fifo(pages, numFrames) {
    let frames = new Array(numFrames).fill(-1);
    let queue = [];
    let faults = 0;
    let steps = [];
    for (let page of pages) {
        let status = 'HIT';
        let index = frames.indexOf(page);
        if (index === -1) {
            status = 'FAULT';
            faults++;
            if (queue.length < numFrames) {
                frames[queue.length] = page;
                queue.push(page);
            } else {
                let oldest = queue.shift();
                let oldestIndex = frames.indexOf(oldest);
                frames[oldestIndex] = page;
                queue.push(page);
            }
        }
        steps.push({page, frames: [...frames], status});
    }
    return {steps, faults};
}

function lru(pages, numFrames) {
    let frames = new Array(numFrames).fill(-1);
    let recent = new Map();
    let faults = 0;
    let steps = [];
    for (let i = 0; i < pages.length; i++) {
        let page = pages[i];
        let status = 'HIT';
        if (!frames.includes(page)) {
            status = 'FAULT';
            faults++;
            if (frames.includes(-1)) {
                let idx = frames.indexOf(-1);
                frames[idx] = page;
            } else {
                let lruPage = frames.reduce((min, p) => (recent.get(p) || 0) < (recent.get(min) || 0) ? p : min);
                let idx = frames.indexOf(lruPage);
                frames[idx] = page;
            }
        }
        recent.set(page, i);
        steps.push({page, frames: [...frames], status});
    }
    return {steps, faults};
}

function optimal(pages, numFrames) {
    let frames = new Array(numFrames).fill(-1);
    let faults = 0;
    let steps = [];
    for (let i = 0; i < pages.length; i++) {
        let page = pages[i];
        let status = 'HIT';
        if (!frames.includes(page)) {
            status = 'FAULT';
            faults++;
            if (frames.includes(-1)) {
                let idx = frames.indexOf(-1);
                frames[idx] = page;
            } else {
                let future = pages.slice(i + 1);
                let toReplace = -1;
                let maxDist = -1;
                for (let j = 0; j < frames.length; j++) {
                    let dist = future.indexOf(frames[j]);
                    if (dist === -1) {
                        toReplace = j;
                        break;
                    } else if (dist > maxDist) {
                        maxDist = dist;
                        toReplace = j;
                    }
                }
                frames[toReplace] = page;
            }
        }
        steps.push({page, frames: [...frames], status});
    }
    return {steps, faults};
}

fifoBtn.addEventListener('click', () => {
    let pages = parsePages(pagesInput.value);
    let frames = parseInt(framesInput.value);
    let error = validate(pages, frames);
    if (error) {
        showError(error);
        return;
    }
    fifoResult.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    setTimeout(() => {
        let result = fifo(pages, frames);
        fifoResult.innerHTML = createTable(result.steps, result.faults, 'FIFO (First In, First Out): Replaces the oldest page in memory.');
        fifoResult.classList.add('fade-in');
    }, 100);
});

lruBtn.addEventListener('click', () => {
    let pages = parsePages(pagesInput.value);
    let frames = parseInt(framesInput.value);
    let error = validate(pages, frames);
    if (error) {
        showError(error);
        return;
    }
    lruResult.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    setTimeout(() => {
        let result = lru(pages, frames);
        lruResult.innerHTML = createTable(result.steps, result.faults, 'LRU (Least Recently Used): Replaces the page that has not been used for the longest time.');
        lruResult.classList.add('fade-in');
    }, 100);
});

optimalBtn.addEventListener('click', () => {
    let pages = parsePages(pagesInput.value);
    let frames = parseInt(framesInput.value);
    let error = validate(pages, frames);
    if (error) {
        showError(error);
        return;
    }
    optimalResult.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    setTimeout(() => {
        let result = optimal(pages, frames);
        optimalResult.innerHTML = createTable(result.steps, result.faults, 'Optimal: Replaces the page that will not be used for the longest time in the future.');
        optimalResult.classList.add('fade-in');
    }, 100);
});

exampleBtn.addEventListener('click', () => {
    pagesInput.value = '7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1';
    framesInput.value = '3';
    errorMessage.classList.remove('show');
});

randomBtn.addEventListener('click', () => {
    let numPages = Math.floor(Math.random() * 15) + 5; // 5 to 20 pages
    let pages = [];
    for (let i = 0; i < numPages; i++) {
        pages.push(Math.floor(Math.random() * 10)); // 0-9
    }
    pagesInput.value = pages.join(',');
    framesInput.value = Math.floor(Math.random() * 4) + 2; // 2-5 frames
    errorMessage.classList.remove('show');
});

runAllBtn.addEventListener('click', runAll);

resetBtn.addEventListener('click', () => {
    fifoResult.innerHTML = '';
    lruResult.innerHTML = '';
    optimalResult.innerHTML = '';
    pagesInput.value = '';
    framesInput.value = '';
    errorMessage.classList.remove('show');
    summary.style.display = 'none';
    fifoResult.classList.remove('fade-in');
    lruResult.classList.remove('fade-in');
    optimalResult.classList.remove('fade-in');
});