let matches = JSON.parse(localStorage.getItem('pokemonMatches')) || [];

// 並べ替えの状態を管理する変数
let currentSortKey = 'encounter'; // 初期は遭遇率順
let currentSortOrder = 'desc';    // 初期は高い順(降順)

// フォーム送信時
document.getElementById('record-form').addEventListener('submit', function(e) {
    e.preventDefault();

    const isWin = document.querySelector('input[name="result"]:checked').value === 'win';
    const myPartyName = document.getElementById('my-party-name').value.trim(); // 自分のパーティ名
    
    const enemyInputs = document.querySelectorAll('.enemy-mon');
    const party = Array.from(enemyInputs).map(input => input.value.trim()).filter(val => val !== "");

    const selectedRows = document.querySelectorAll('.selected-row');
    const selected = [];
    selectedRows.forEach(row => {
        const name = row.querySelector('.selected-mon').value.trim();
        const difficulty = parseInt(row.querySelector('.difficulty').value);
        if (name) {
            selected.push({ name, difficulty });
        }
    });

    const reflection = document.getElementById('reflection').value;

    const matchData = { isWin, myPartyName, party, selected, reflection };
    matches.push(matchData);
    
    localStorage.setItem('pokemonMatches', JSON.stringify(matches));
    
    updateMyPartySelect(); // フィルターの選択肢を更新
    updateStats();
    
    // フォームをリセット（ただし自分のパーティ名は次も使い回せるよう残す）
    document.querySelector('input[name="result"]:checked').checked = false;
    enemyInputs.forEach(i => i.value = '');
    document.querySelectorAll('.selected-mon').forEach(i => i.value = '');
    document.querySelectorAll('.difficulty').forEach(s => s.value = '3');
    document.getElementById('reflection').value = 'なし';
    
    alert('記録しました！');
});

// 全データ消去
document.getElementById('clear-btn').addEventListener('click', function() {
    if (confirm('本当にすべての記録を消去しますか？')) {
        matches = [];
        localStorage.removeItem('pokemonMatches');
        updateMyPartySelect();
        updateStats();
    }
});

// 自分のパーティ名の選択肢（プルダウン）を自動更新する関数
function updateMyPartySelect() {
    const select = document.getElementById('filter-my-party');
    const currentValue = select.value; // 現在選ばれているものを覚えておく
    
    // 一度すべての選択肢をクリアして「すべて」だけにする
    select.innerHTML = '<option value="all">すべての対戦データ</option>';
    
    // 重複のないパーティ名リストを作る
    const partyNames = [...new Set(matches.map(m => m.myPartyName).filter(name => name))];
    
    partyNames.forEach(name => {
        const option = document.createElement('option');
        option.value = name;
        option.innerText = name;
        select.appendChild(option);
    });

    // 元々選ばれていたものがあれば、それを再選択する
    if (partyNames.includes(currentValue)) {
        select.value = currentValue;
    }
}

// フィルターが切り替わったら再計算
document.getElementById('filter-my-party').addEventListener('change', updateStats);

// ヘッダーがクリックされたら並べ替えを変更
document.querySelectorAll('th.sortable').forEach(th => {
    th.addEventListener('click', () => {
        const sortKey = th.getAttribute('data-sort');
        if (currentSortKey === sortKey) {
            // 同じ項目をクリックした場合は、高い順↔低い順を切り替え
            currentSortOrder = currentSortOrder === 'desc' ? 'asc' : 'desc';
        } else {
            // 違う項目をクリックした場合は、その項目の高い順にする
            currentSortKey = sortKey;
            currentSortOrder = 'desc';
        }
        updateStats();
    });
});

// 統計データを計算して表示
function updateStats() {
    const selectedPartyFilter = document.getElementById('filter-my-party').value;
    
    // 自分のパーティ名でデータを絞り込む
    let filteredMatches = matches;
    if (selectedPartyFilter !== 'all') {
        filteredMatches = matches.filter(m => m.myPartyName === selectedPartyFilter);
    }

    const totalMatches = filteredMatches.length;
    
    if (totalMatches === 0) {
        document.getElementById('overall-stats').innerText = "該当する記録がありません。";
        document.querySelector('#pokemon-stats-table tbody').innerHTML = "";
        document.getElementById('reflection-stats').innerHTML = "";
        return;
    }

    // 全体勝率
    const wins = filteredMatches.filter(m => m.isWin).length;
    const winRate = ((wins / totalMatches) * 100).toFixed(1);
    document.getElementById('overall-stats').innerText = `対象試合数: ${totalMatches} 試合 | 勝率: ${winRate}%`;

    const pokemonStats = {};
    const reflectionCounts = {};

    filteredMatches.forEach(match => {
        reflectionCounts[match.reflection] = (reflectionCounts[match.reflection] || 0) + 1;

        match.party.forEach(mon => {
            if (!pokemonStats[mon]) initPokemonStat(pokemonStats, mon);
            pokemonStats[mon].inParty++;
            if (match.isWin) pokemonStats[mon].inPartyWins++;
        });

        match.selected.forEach(sel => {
            if (!pokemonStats[sel.name]) initPokemonStat(pokemonStats, sel.name);
            pokemonStats[sel.name].selected++;
            if (match.isWin) pokemonStats[sel.name].selectedWins++;
            pokemonStats[sel.name].difficultySum += sel.difficulty;
            pokemonStats[sel.name].reflections[match.reflection] = (pokemonStats[sel.name].reflections[match.reflection] || 0) + 1;
        });
    });

    renderPokemonTable(pokemonStats, totalMatches);
    renderReflectionStats(reflectionCounts, totalMatches);
}

function initPokemonStat(statsObj, name) {
    statsObj[name] = {
        name: name,
        inParty: 0,
        inPartyWins: 0,
        selected: 0,
        selectedWins: 0,
        difficultySum: 0,
        reflections: {}
    };
}

// テーブル描画と並べ替え処理
function renderPokemonTable(pokemonStats, totalMatches) {
    const tbody = document.querySelector('#pokemon-stats-table tbody');
    tbody.innerHTML = '';

    // 計算済みの配列を作る
    const list = Object.keys(pokemonStats).map(name => {
        const s = pokemonStats[name];
        return {
            name: s.name,
            encounter: s.inParty / totalMatches,
            partyWin: s.inParty > 0 ? s.inPartyWins / s.inParty : 0,
            selection: s.inParty > 0 ? s.selected / s.inParty : 0,
            selectWin: s.selected > 0 ? s.selectedWins / s.selected : -1, // 選出なしは-1
            difficulty: s.selected > 0 ? s.difficultySum / s.selected : 0,
            raw: s
        };
    });

    // 【並べ替えロジック】
    list.sort((a, b) => {
        let valA = a[currentSortKey];
        let valB = b[currentSortKey];

        // 文字列（名前）の場合の処理
        if (currentSortKey === 'name') {
            return currentSortOrder === 'desc' ? valB.localeCompare(valA) : valA.localeCompare(valB);
        }

        // 数値の場合の処理
        return currentSortOrder === 'desc' ? valB - valA : valA - valB;
    });

    // 画面に表示
    list.forEach(item => {
        const s = item.raw;
        const encounterRate = (item.encounter * 100).toFixed(1);
        const partyWinRate = (item.partyWin * 100).toFixed(1);
        const selectionRate = (item.selection * 100).toFixed(1);
        const selectedWinRate = item.selectWin >= 0 ? (item.selectWin * 100).toFixed(1) + '%' : '-';
        const avgDifficulty = s.selected > 0 ? item.difficulty.toFixed(1) : '-';
        
        let topReflection = '-';
        if (s.selected > 0 && Object.keys(s.reflections).length > 0) {
            topReflection = Object.keys(s.reflections).reduce((a, b) => s.reflections[a] > s.reflections[b] ? a : b);
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${item.name}</strong></td>
            <td>${encounterRate}%<br><small>(${s.inParty}/${totalMatches})</small></td>
            <td>${partyWinRate}%<br><small>(${s.inPartyWins}/${s.inParty})</small></td>
            <td>${selectionRate}%<br><small>(${s.selected}/${s.inParty})</small></td>
            <td>${selectedWinRate}</td>
            <td>${avgDifficulty}</td>
            <td>${topReflection}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderReflectionStats(reflectionCounts, totalMatches) {
    const ul = document.getElementById('reflection-stats');
    ul.innerHTML = '';
    const sortedReflections = Object.keys(reflectionCounts).sort((a, b) => reflectionCounts[b] - reflectionCounts[a]);

    sortedReflections.forEach(ref => {
        const count = reflectionCounts[ref];
        const rate = ((count / totalMatches) * 100).toFixed(1);
        const li = document.createElement('li');
        li.innerText = `${ref}: ${rate}% (${count}回)`;
        ul.appendChild(li);
    });
}

// 最初の起動時
updateMyPartySelect();
updateStats();