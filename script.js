document.addEventListener('DOMContentLoaded', () => {

    // Matrizes de multiplicadores exatos extraídos via engenharia reversa do Leguito
    // O baseline puro absoluto é sempre o Red Dot (1.00)

    const fovMultipliersGyro = {
        'tpp': 1.07,
        'fpp': 1.03,
        'reddot': 1.00,
        '2x': 0.76,
        '3x': 0.58,
        '4x': 0.45,
        '6x': 0.34,
        '8x': 0.28
    };

    const fovMultipliersLens = {
        'tpp': 5.25,
        'fpp': 4.88,
        'reddot': 1.00,
        '2x': 0.72,
        '3x': 0.57,
        '4x': 0.43,
        '6x': 0.31,
        '8x': 0.22
    };

    const scopeLabels = {
        'tpp': '3ª Pessoa Sem Mira',
        'fpp': '1ª Pessoa Sem Mira',
        'reddot': 'Red Dot / Holo',
        '2x': 'Mira 2x',
        '3x': 'Mira 3x',
        '4x': 'Mira 4x',
        '6x': 'Mira 6x',
        '8x': 'Mira 8x'
    };

    const weaponData = {
        'generic': { name: 'Sensi Geral (Padrão)', recoil: 35, range: 20, isGeneric: true, ammo: 'generic' },

        // 5.56 mm
        'm416': { name: 'M416', recoil: 35, range: 36, ammo: '5.56' },
        'aug': { name: 'AUG', recoil: 30, range: 36, ammo: '5.56' },
        'scar': { name: 'SCAR-L', recoil: 32, range: 36, ammo: '5.56' },
        'm16a4': { name: 'M16A4', recoil: 34, range: 45, ammo: '5.56' },
        'qbz': { name: 'QBZ', recoil: 33, range: 36, ammo: '5.56' },
        'g36c': { name: 'G36C', recoil: 32, range: 38, ammo: '5.56' },
        'famas': { name: 'FAMAS', recoil: 38, range: 25, ammo: '5.56' },
        'mini14': { name: 'Mini14', recoil: 35, range: 50, ammo: '5.56' },
        'mk12': { name: 'Mk12', recoil: 36, range: 52, ammo: '5.56' },
        'm249': { name: 'M249', recoil: 45, range: 40, ammo: '5.56' },

        // 7.62 mm
        'akm': { name: 'AKM', recoil: 40, range: 38, ammo: '7.62' },
        'm762': { name: 'Beryl M762', recoil: 40, range: 38, ammo: '7.62' },
        'groza': { name: 'GROZA', recoil: 38, range: 30, ammo: '7.62' },
        'ace32': { name: 'ACE32', recoil: 39, range: 35, ammo: '7.62' },
        'honeybadger': { name: 'Honey Badger', recoil: 38, range: 30, ammo: '7.62' },
        'mk47mutant': { name: 'Mk47 Mutant', recoil: 42, range: 40, ammo: '7.62' },
        'mk14': { name: 'MK14', recoil: 50, range: 60, ammo: '7.62' },
        'slr': { name: 'SLR', recoil: 50, range: 55, ammo: '7.62' },
        'sks': { name: 'SKS', recoil: 48, range: 50, ammo: '7.62' },
        'dp28': { name: 'DP-28', recoil: 30, range: 45, ammo: '7.62' },
        'mg3': { name: 'MG3', recoil: 42, range: 35, ammo: '7.62' },
        'kar98k': { name: 'Kar98k', recoil: 20, range: 80, ammo: '7.62' },
        'm24': { name: 'M24', recoil: 20, range: 80, ammo: '7.62' },
        'mosin': { name: 'Mosin Nagant', recoil: 20, range: 80, ammo: '7.62' }
    };

    function populateWeapons() {
        const selects = ['arma-origem-lens', 'arma-origem-gyro'];
        const allowedOrigins = ['m416', 'akm']; // Dropdowns will only show these

        selects.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            allowedOrigins.forEach(key => {
                if (weaponData[key]) {
                    const opt = document.createElement('option');
                    opt.value = key;
                    opt.innerText = weaponData[key].name;
                    el.appendChild(opt);
                }
            });
        });
    }

    populateWeapons();

    function getWeaponFactor(wpnKey) {
        const stats = weaponData[wpnKey];
        if (!stats || stats.isGeneric) return 1.0;

        // Fator de recuo e alcance:
        // Se a arma tem MENOS recuo que a M416 (ex: AUG 30 vs M4 35), o fator precisa ser MAIOR que 1.0.
        // A AUG precisa de +15.9% a mais que a M416 (ex: M4=144, AUG=167). Diferença de recuo é -5.
        // Fator = 1.0 + ((Diferença_de_Recuo_para_Baixo) * 0.0318)

        let recDifM4 = 35 - stats.recoil;
        // Para AUG: 35 - 30 = +5. Para AKM: 35 - 40 = -5.

        // Aplica uma taxa de 3.19% de aumento/diminuição na sensi para cada "ponto" de diferença no recuo.
        const f_recuo = recDifM4 * 0.0319; // Para AUG (+5): +0.1595 (15.9%)

        // Alcance (menor impacto)
        const f_alcance = (36 - stats.range) * 0.005;

        let finalFactor = 1 + f_recuo + f_alcance;

        // Limite de segurança de variação de sensi (0.7 a 1.4 do baseline da M416)
        if (finalFactor < 0.7) finalFactor = 0.7;
        if (finalFactor > 1.4) finalFactor = 1.4;

        return finalFactor;
    }

    function calculateFor(type) {
        const baseValueInput = document.getElementById(`base-value-${type}`).value;
        const scopeUsed = document.getElementById(`base-scope-${type}`).value;
        const armaOrigem = document.getElementById(`arma-origem-${type}`).value;
        const microAdj = parseFloat(document.getElementById(`micro-${type}`).value || 0);

        if (!baseValueInput || isNaN(baseValueInput) || baseValueInput <= 0) {
            showToast("Por favor, insira um valor válido de sensibilidade!", true);
            return;
        }

        const baseVal = parseFloat(baseValueInput);
        const currentFovMultipliers = type === 'gyro' ? fovMultipliersGyro : fovMultipliersLens;

        const origemFactor = getWeaponFactor(armaOrigem);
        const normalizedBaseVal = baseVal / origemFactor;
        const absoluteBaselineRedDot = normalizedBaseVal / currentFovMultipliers[scopeUsed];
        const microMultiplier = 1 + (microAdj / 100);

        const originAmmo = weaponData[armaOrigem].ammo;
        const targetWeapons = Object.entries(weaponData).filter(([key, data]) => data.ammo === originAmmo);

        const tablesContainer = document.getElementById(`tables-container-${type}`);
        tablesContainer.innerHTML = '';

        targetWeapons.forEach(([destKey, destData], index) => {
            const destinoFactor = getWeaponFactor(destKey);

            const finalValues = {};
            for (const [scope, mult] of Object.entries(currentFovMultipliers)) {
                let val = absoluteBaselineRedDot * mult * destinoFactor * microMultiplier;
                let limitVal = Math.round(val);
                if (limitVal > (type === 'gyro' ? 400 : 300)) limitVal = (type === 'gyro' ? 400 : 300);
                if (limitVal < 1) limitVal = 1;
                finalValues[scope] = limitVal;
            }

            const tableId = `unified-list-${type}-${index}`;
            const themeClass = type === 'gyro' ? '#bb00ff' : '#0088ff';

            const tableHTML = `
                <div class="result-table glass-panel">
                    <div class="table-header">
                        <h3 style="color: ${themeClass};">${destData.name}</h3>
                    </div>
                    <ul class="sens-list" id="${tableId}">
                        ${['tpp', 'fpp', 'reddot', '2x', '3x', '4x', '6x', '8x'].map(scope => `
                            <li><span>${scopeLabels[scope]}</span> <span>${finalValues[scope]}</span></li>
                        `).join('')}
                    </ul>
                    <button class="copy-btn" data-target="${tableId}">Copiar Valores</button>
                </div>
            `;
            tablesContainer.insertAdjacentHTML('beforeend', tableHTML);
        });

        const resultsWrapper = document.getElementById(`results-wrapper-${type}`);
        resultsWrapper.classList.remove('hidden');
    }

    document.getElementById('calc-btn-lens').addEventListener('click', () => calculateFor('lens'));
    document.getElementById('calc-btn-gyro').addEventListener('click', () => calculateFor('gyro'));

    const toast = document.getElementById('toast');

    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('copy-btn')) {
            const targetId = e.target.dataset.target;
            const list = document.getElementById(targetId);
            if (!list) return;

            let textToCopy = Array.from(list.children)
                .map(li => `${li.children[0].innerText}: ${li.children[1].innerText}`)
                .join('\\n');

            navigator.clipboard.writeText(textToCopy).then(() => {
                showToast("Valores copiados para a área de transferência!");
            }).catch(err => {
                showToast("Erro ao copiar! Tente manualmente.", true);
            });
        }
    });

    function showToast(msg, isError = false) {
        toast.innerText = msg;
        toast.style.background = isError ? 'var(--danger)' : 'var(--success)';
        toast.style.color = isError ? '#fff' : '#000';
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // Toggle modo de jogo (exibição do Giroscópio)
    const playstyleRadios = document.querySelectorAll('input[name="playstyle"]');
    const gyroSection = document.getElementById('gyro-calculator-section');
    const calculatorCards = document.querySelector('.calculator-cards');

    playstyleRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.value === 'giro') {
                gyroSection.classList.remove('hidden');
                calculatorCards.style.gridTemplateColumns = '1fr 1fr';
            } else {
                gyroSection.classList.add('hidden');
                calculatorCards.style.gridTemplateColumns = '1fr';
            }
        });
    });

    // Estado inicial
    calculatorCards.style.gridTemplateColumns = '1fr';

});
