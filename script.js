// State Management
let state = {
    expenses: [],
    bills: [],
    water: {}, 
    budget: 10000,
    goals: [],
    theme: localStorage.getItem('theme') || 'light',
    user: JSON.parse(localStorage.getItem('user')) || null
};

// Category Icons Mapping
const categoryIcons = {
    'Food': '🍕',
    'Travel': '✈️',
    'Bills': '📄',
    'Shopping': '🛍️',
    'Others': '📦',
    'Water': '💧'
};

// Charts References
let categoryChart, trendChart, waterChart, weeklyTrendChart, comparisonBarChart;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    // Set theme first
    document.body.setAttribute('data-theme', state.theme);
    updateThemeUI();

    // Check Login State
    if (state.user) {
        loadUserData(state.user.email);
        showApp();
    } else {
        showLogin();
    }

    const budgetCard = document.querySelector('.card:has(#monthlyBudgetDisplay)');
    if (budgetCard) {
        budgetCard.style.cursor = 'pointer';
        budgetCard.title = 'Click to update budget';
        budgetCard.onclick = updateBudget;
    }

    setupEventListeners();
});

function updateBudget() {
    const newBudget = prompt('Enter your monthly budget:', state.budget);
    if (newBudget !== null && !isNaN(newBudget) && newBudget > 0) {
        state.budget = parseFloat(newBudget);
        syncStorage();
        updateDashboard();
    }
}

function loadUserData(email) {
    // Load data specific to this email
    state.expenses = JSON.parse(localStorage.getItem(`expenses_${email}`)) || [];
    state.bills = JSON.parse(localStorage.getItem(`bills_${email}`)) || [];
    state.water = JSON.parse(localStorage.getItem(`water_${email}`)) || {};
    state.budget = parseFloat(localStorage.getItem(`budget_${email}`)) || 10000;
    state.goals = JSON.parse(localStorage.getItem(`goals_${email}`)) || [];
}

function showLogin() {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('main-app').style.display = 'none';
    lucide.createIcons();
}

function showApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    document.getElementById('userDisplay').style.display = 'flex';
    document.getElementById('displayEmail').innerText = state.user.email;
    
    // Personalize Greeting
    const name = state.user.email.split('@')[0];
    const greeting = getGreeting();
    document.getElementById('pageTitle').innerHTML = `${greeting}, ${name} <i data-lucide="sparkles" style="width:20px; color:var(--accent);"></i>`;
    
    // Initialize Dashboard after data is loaded
    renderDate();
    initCharts(); // Initialize charts first
    updateDashboard(); // Then update dashboard (which now can update charts)
    renderExpenses();
    renderBills();
    lucide.createIcons();
}

function renderDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const dateStr = new Date().toLocaleDateString('en-US', options);
    const dateEl = document.getElementById('currentDate');
    if (dateEl) {
        dateEl.innerHTML = `<span class="date-highlight">${dateStr}</span>`;
    }
}

function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning ☀️';
    if (hour < 17) return 'Good Afternoon 🌤️';
    return 'Good Evening 🌙';
}

function login(email, password) {
    // Basic validation: Email must contain @ and password must be at least 4 chars
    if (!email.includes('@')) {
        alert('Please enter a valid host email address.');
        return;
    }
    if (password.length < 4) {
        alert('Password must be at least 4 characters.');
        return;
    }

    state.user = { email, loginTime: Date.now() };
    localStorage.setItem('user', JSON.stringify(state.user));
    
    // Load this user's data
    loadUserData(email);
    
    showApp();
}

function logout() {
    if (confirm('Are you sure you want to sign out?')) {
        state.user = null;
        localStorage.removeItem('user');
        location.reload(); 
    }
}

function setupEventListeners() {
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    
    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('userEmail').value;
        const password = document.getElementById('userPassword').value;
        login(email, password);
    });

    document.getElementById('expenseForm').addEventListener('submit', (e) => { e.preventDefault(); saveExpense(); });
    document.getElementById('billForm').addEventListener('submit', (e) => { e.preventDefault(); saveBill(); });
    document.getElementById('expenseSearch').addEventListener('input', renderExpenses);
    document.getElementById('categoryFilter').addEventListener('change', renderExpenses);
    document.getElementById('exportBtn').addEventListener('click', exportToCSV);
}

// --- CORE LOGIC: EXPENSES ---
function saveExpense() {
    const amount = parseFloat(document.getElementById('expAmount').value);
    const category = document.getElementById('expCategory').value;
    const date = document.getElementById('expDate').value;
    const location = document.getElementById('expLocation').value || 'Unknown';
    const desc = document.getElementById('expDesc').value || 'No description';

    if (isNaN(amount) || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }

    state.expenses.push({ id: Date.now(), amount, category, date, location, description: desc });
    
    // Alert logic
    checkBudgetAlerts();
    syncStorage();
    closeModal('expense');
    renderExpenses();
    updateDashboard();
}

function deleteExpense(id) {
    if (confirm('Delete this transaction?')) {
        state.expenses = state.expenses.filter(exp => exp.id !== id);
        syncStorage();
        renderExpenses();
        updateDashboard();
    }
}

function renderExpenses() {
    const list = document.getElementById('expenseList');
    if (!list) return;

    const searchTerm = document.getElementById('expenseSearch').value.toLowerCase();
    const filterCat = document.getElementById('categoryFilter').value;

    const filtered = state.expenses.filter(exp => {
        const matchesSearch = exp.description.toLowerCase().includes(searchTerm) || exp.category.toLowerCase().includes(searchTerm);
        const matchesCat = filterCat === 'All' || exp.category === filterCat;
        return matchesSearch && matchesCat;
    }).sort((a, b) => new Date(b.date) - new Date(a.date));

    list.innerHTML = filtered.map(exp => `
        <tr>
            <td>${new Date(exp.date).toLocaleDateString('en-IN', {day: '2-digit', month: 'short'})}</td>
            <td><span class="badge">${categoryIcons[exp.category] || ''} ${exp.category}</span></td>
            <td>${exp.description}</td>
            <td><i data-lucide="map-pin" style="width: 12px;"></i> ${exp.location || 'N/A'}</td>
            <td style="font-weight: 700; color: var(--text-main);">₹${exp.amount.toLocaleString()}</td>
            <td>
                <button class="btn btn-ghost" onclick="deleteExpense(${exp.id})" style="padding: 0.5rem; border: none;">
                    <i data-lucide="trash-2" style="width: 18px; color: var(--danger);"></i>
                </button>
            </td>
        </tr>
    `).join('');
    lucide.createIcons();
}

// --- SMART BUDGET & PREDICTION LOGIC ---
function renderBudgetModule() {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    // Daily Spending Analysis
    const spendToday = state.expenses.filter(e => e.date === todayStr).reduce((s, e) => s + e.amount, 0);
    const spendYesterday = state.expenses.filter(e => e.date === yesterdayStr).reduce((s, e) => s + e.amount, 0);
    
    document.getElementById('spendToday').innerText = `₹${spendToday.toLocaleString()}`;
    document.getElementById('spendYesterday').innerText = `₹${spendYesterday.toLocaleString()}`;
    
    const changeEl = document.getElementById('spendingChange');
    if (spendYesterday > 0) {
        const diff = ((spendToday - spendYesterday) / spendYesterday) * 100;
        changeEl.innerText = `${diff > 0 ? '+' : ''}${Math.round(diff)}%`;
        changeEl.className = diff > 0 ? 'font-bold text-danger' : 'font-bold text-success';
    } else {
        changeEl.innerText = spendToday > 0 ? 'New' : 'None';
        changeEl.className = 'font-bold text-muted';
    }

    // Budget Meter
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const monthlyExpenses = state.expenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const currentDay = now.getDate();
    const fixedWaterCost = currentDay * 10;
    const totalSpent = monthlyExpenses.reduce((s, e) => s + e.amount, 0) + fixedWaterCost;
    const usagePercent = Math.min((totalSpent / state.budget) * 100, 100);

    animateValue('budgetMeterPercent', 0, usagePercent, 800, '');
    animateValue('budgetMeterSpent', 0, totalSpent, 800);

    const circle = document.getElementById('budgetMeterCircle');
    if (circle) {
        const radius = circle.r.baseVal.value;
        const circumference = radius * 2 * Math.PI;
        circle.style.strokeDasharray = `${circumference} ${circumference}`;
        circle.style.strokeDashoffset = circumference - (usagePercent / 100) * circumference;
    }

    const statusEl = document.getElementById('predictionStatus');
    if (usagePercent > 90) {
        statusEl.innerText = "CRITICAL";
        statusEl.className = "prediction-status warning";
    } else if (usagePercent > 70) {
        statusEl.innerText = "WARNING";
        statusEl.className = "prediction-status warning";
    } else {
        statusEl.innerText = "ON TRACK";
        statusEl.className = "prediction-status";
    }

    // AI Suggestions
    const aiMsg = document.getElementById('aiBudgetMessage');
    if (usagePercent > 80) {
        aiMsg.innerText = `You've used ${Math.round(usagePercent)}% of your budget. Consider reducing non-essential spending to last through the month. ⚠️`;
    } else if (usagePercent > 50) {
        aiMsg.innerText = "At this rate, you're doing okay, but watch out for impulse purchases! 💡";
    } else {
        aiMsg.innerText = "Great job! You are well within your budget limits. Keep it up! 🎉";
    }

    // Category Allocation
    const cats = {};
    monthlyExpenses.forEach(e => cats[e.category] = (cats[e.category] || 0) + e.amount);
    const sortedCats = Object.entries(cats).sort((a,b) => b[1] - a[1]);
    
    const allocationList = document.getElementById('categoryAllocation');
    if (allocationList) {
        allocationList.innerHTML = sortedCats.slice(0, 4).map(([cat, amt]) => `
            <div class="allocation-item">
                <div class="allocation-info">
                    <span>${cat}</span>
                    <span>₹${Math.round(amt).toLocaleString()}</span>
                </div>
                <div class="allocation-bar-bg">
                    <div class="allocation-bar-fill" style="width: ${(amt / totalSpent * 100).toFixed(1)}%"></div>
                </div>
            </div>
        `).join('');
    }

    // Exhaustion Prediction
    const dailyAvg = totalSpent / currentDay;
    const remaining = state.budget - totalSpent;
    const daysLeft = Math.floor(remaining / dailyAvg);
    
    const exDateEl = document.getElementById('exhaustionDate');
    const exWarnEl = document.getElementById('exhaustionWarning');
    
    if (remaining <= 0) {
        exDateEl.innerText = "EXCEEDED";
        exWarnEl.innerText = "You have already spent your budget.";
    } else if (daysLeft < 0 || isNaN(daysLeft)) {
        exDateEl.innerText = "STABLE";
        exWarnEl.innerText = "No spending detected yet.";
    } else {
        const predictDate = new Date();
        predictDate.setDate(now.getDate() + daysLeft);
        exDateEl.innerText = predictDate.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
        exWarnEl.innerText = `At this rate, your budget will last for ${daysLeft} more days.`;
    }

    renderPredictionChart(monthlyExpenses);
}

function renderPredictionChart(expenses) {
    const ctx = document.getElementById('predictionChart').getContext('2d');
    if (trendChart) trendChart.destroy();

    const last7Days = [...Array(7)].map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
    });

    const data = last7Days.map(date => expenses.filter(e => e.date === date).reduce((s, e) => s + e.amount, 0));

    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: last7Days.map(d => new Date(d).toLocaleDateString(undefined, {weekday: 'short'})),
            datasets: [{
                label: 'Spending Velocity',
                data: data,
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

// --- BILLS LOGIC ---
function saveBill() {
    const name = document.getElementById('billName').value;
    const amount = parseFloat(document.getElementById('billAmount').value);
    const day = parseInt(document.getElementById('billDay').value);

    state.bills.push({ id: Date.now(), name, amount, day, paid: false });
    syncStorage();
    closeModal('bill');
    renderBills();
    updateDashboard();
}

function toggleBillStatus(id) {
    const bill = state.bills.find(b => b.id === id);
    if (bill) {
        bill.paid = !bill.paid;
        syncStorage();
        renderBills();
        updateDashboard();
    }
}

function renderBills() {
    const list = document.getElementById('billList');
    if (!list) return;

    list.innerHTML = state.bills.map(bill => `
        <tr>
            <td>${bill.name}</td>
            <td>₹${bill.amount.toLocaleString()}</td>
            <td>Day ${bill.day}</td>
            <td>
                <span class="badge" style="background: ${bill.paid ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'}; color: ${bill.paid ? 'var(--success)' : 'var(--danger)'}">
                    ${bill.paid ? 'Settled' : 'Pending'}
                </span>
            </td>
            <td>
                <button class="btn btn-ghost" onclick="showInvoice(${bill.id})" title="View Visual Bill" style="padding: 0.5rem;">
                    <i data-lucide="eye" style="width: 18px; color: var(--primary);"></i>
                </button>
                <button class="btn btn-ghost" onclick="toggleBillStatus(${bill.id})" title="${bill.paid ? 'Mark Unpaid' : 'Mark Paid'}" style="padding: 0.5rem;">
                    <i data-lucide="${bill.paid ? 'refresh-cw' : 'check-circle'}" style="width: 18px;"></i>
                </button>
            </td>
        </tr>
    `).join('');
    lucide.createIcons();
}

// --- DASHBOARD CALCULATIONS ---
function updateDashboard() {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const currentDay = new Date().getDate();
    
    const monthlyExpenses = state.expenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const fixedWaterCost = currentDay * 10;
    const baseExpensesAmount = monthlyExpenses.reduce((s, e) => s + e.amount, 0);
    
    let totalWaterCost = 0;
    let totalWaterCount = 0;
    Object.keys(state.water).forEach(date => {
        const d = new Date(date);
        if(d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
            // Note: Since we moved to ML/Liters, we don't multiply by rate here 
            // unless the user specifically has a rate for it.
            // For now, we'll keep the logic consistent with manual expense logs.
            totalWaterCount += state.water[date].count;
        }
    });

    const paidBillsAmount = state.bills.filter(b => b.paid).reduce((sum, b) => sum + b.amount, 0);
    const unpaidBills = state.bills.filter(b => !b.paid);

    const totalSpent = baseExpensesAmount + fixedWaterCost + paidBillsAmount;
    
    // Consolidate for Insights & Charts
    const consolidatedExpenses = [...monthlyExpenses];
    if (totalWaterCost > 0) {
        consolidatedExpenses.push({ category: 'Water', amount: totalWaterCost, date: new Date().toISOString() });
    }
    state.bills.filter(b => b.paid).forEach(b => {
        consolidatedExpenses.push({ category: 'Bills', amount: b.amount, date: new Date().toISOString(), description: b.name });
    });

    // Update dashboard elements with animation
    animateValue('totalSpending', 0, totalSpent, 1000);
    animateValue('totalWaterExpense', 0, totalWaterCost, 1000);
    document.getElementById('waterStats').innerText = `${totalWaterCount} units consumed`;
    document.getElementById('unpaidBillsCount').innerText = unpaidBills.length;
    
    const remaining = state.budget - totalSpent;
    const budgetEl = document.getElementById('budgetRemaining');
    
    if (remaining < 0) {
        budgetEl.className = 'card-trend text-danger';
        budgetEl.innerHTML = `<i data-lucide="alert-circle"></i> ₹${Math.abs(remaining).toLocaleString()} Over Budget`;
    } else {
        budgetEl.className = 'card-trend text-success';
        budgetEl.innerHTML = `<i data-lucide="check-circle"></i> ₹${remaining.toLocaleString()} Remaining`;
    }

    updateInsights(consolidatedExpenses, totalSpent);
    renderGoals();
    updateStreaks();
    if(categoryChart) updateCharts(consolidatedExpenses);
}

function updateStreaks() {
    // Basic streak logic: count days where total expenses < budget/30
    const threshold = state.budget / 30;
    const expenseDays = {};
    state.expenses.forEach(e => {
        expenseDays[e.date] = (expenseDays[e.date] || 0) + e.amount;
    });

    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 30; i++) {
        const d = new Date();
        d.setDate(today.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        if (expenseDays[dateStr] === undefined || expenseDays[dateStr] < threshold) {
            streak++;
        } else {
            break;
        }
    }

    const streakEl = document.getElementById('savingsStreak');
    if (streakEl) streakEl.innerText = `${streak} Days`;

    const rankEl = document.getElementById('userRank');
    if (rankEl) {
        if (streak >= 15) rankEl.innerText = 'Gold Saver 👑';
        else if (streak >= 5) rankEl.innerText = 'Silver Saver 🥈';
        else rankEl.innerText = 'Bronze Saver 🥉';
    }
}

function checkBudgetAlerts() {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const totalSpent = state.expenses
        .filter(exp => {
            const d = new Date(exp.date);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        })
        .reduce((sum, exp) => sum + exp.amount, 0);

    if (totalSpent > state.budget * 0.9) {
        showToast('Critical Budget Alert! You have used 90% of your budget.', 'danger');
    } else if (totalSpent > state.budget * 0.75) {
        showToast('Budget Warning: 75% of your limit reached.', 'warning');
    }
}

function updateInsights(expenses, totalSpent) {
    const insightsList = document.getElementById('smartInsightsList');
    if (!insightsList) return;

    if (expenses.length === 0) {
        insightsList.innerHTML = '<div class="card">No spending data available for analysis yet.</div>';
        return;
    }

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const currentDay = now.getDate();

    // 1. Spending Comparison (This Week vs Last Week)
    const oneWeekAgo = new Date(now); oneWeekAgo.setDate(now.getDate() - 7);
    const twoWeeksAgo = new Date(now); twoWeeksAgo.setDate(now.getDate() - 14);
    
    const thisWeekExp = expenses.filter(e => new Date(e.date) >= oneWeekAgo).reduce((s, e) => s + e.amount, 0);
    const lastWeekExp = expenses.filter(e => {
        const d = new Date(e.date);
        return d >= twoWeeksAgo && d < oneWeekAgo;
    }).reduce((s, e) => s + e.amount, 0);
    
    let comparisonMsg = "Spending is stable compared to last week.";
    let comparisonStatus = "neutral";
    if (lastWeekExp > 0) {
        const diff = ((thisWeekExp - lastWeekExp) / lastWeekExp) * 100;
        if (diff > 10) {
            comparisonMsg = `You spent ${Math.abs(Math.round(diff))}% more this week than last week.`;
            comparisonStatus = "danger";
        } else if (diff < -10) {
            comparisonMsg = `Great! You spent ${Math.abs(Math.round(diff))}% less this week than last week.`;
            comparisonStatus = "good";
        }
    }

    // 2. Budget Warning
    const budgetUsage = (totalSpent / state.budget) * 100;
    const budgetStatus = budgetUsage > 90 ? "danger" : budgetUsage > 75 ? "warning" : "good";
    const budgetMsg = `You have used ${Math.round(budgetUsage)}% of your monthly budget (₹${totalSpent.toLocaleString()}).`;

    // 3. Top Category
    const cats = {};
    expenses.forEach(e => cats[e.category] = (cats[e.category] || 0) + e.amount);
    const topCat = Object.entries(cats).sort((a,b) => b[1] - a[1])[0];
    const topCatMsg = topCat ? `${topCat[0]} is your highest expense category (₹${Math.round(topCat[1]).toLocaleString()}).` : "N/A";

    // 4. Daily Average
    const dailyAvg = totalSpent / currentDay;
    const dailyAvgMsg = `Your average daily spending this month is ₹${Math.round(dailyAvg).toLocaleString()}.`;

    // 5. Saving Opportunity
    let savingMsg = "You're doing great! No immediate saving opportunities detected.";
    let savingCat = "good";
    if (topCat && topCat[1] > state.budget * 0.3) {
        savingMsg = `Try reducing ${topCat[0]} spending by ₹${Math.round(topCat[1] * 0.1).toLocaleString()} to save more.`;
        savingCat = "warning";
    }

    // 6. Trend Insight (Last 7 days)
    const trendStatus = thisWeekExp > (lastWeekExp * 1.1) ? "danger" : "good";
    const trendMsg = thisWeekExp > (lastWeekExp * 1.1) ? "Your spending is increasing over the last 7 days." : "Your spending trend is healthy and stable.";

    // 7. Prediction Insight
    const projected = dailyAvg * daysInMonth;
    const diff = projected - state.budget;
    const predictStatus = projected > state.budget ? "danger" : "good";
    const predictMsg = projected > state.budget 
        ? `At this rate, you will exceed your budget by ₹${Math.round(diff).toLocaleString()}.`
        : `At this rate, you will save ₹${Math.round(Math.abs(diff)).toLocaleString()} this month!`;

    // 8. No-Spend Days
    const expenseDays = new Set(expenses.map(e => new Date(e.date).toDateString()));
    const noSpendDays = currentDay - expenseDays.size;
    const noSpendMsg = noSpendDays > 0 ? `Great! You had ${noSpendDays} no-spend days this month 🎉` : "Try to have some no-spend days to boost your savings!";

    // 9. Recurring Expense Detection
    const descriptions = {};
    expenses.forEach(e => descriptions[e.description] = (descriptions[e.description] || 0) + 1);
    const recurring = Object.entries(descriptions).filter(d => d[1] >= 2).map(d => d[0]);
    const recurMsg = recurring.length > 0 ? `Detected recurring payments: ${recurring.slice(0,2).join(', ')}.` : "No recurring monthly expenses detected yet.";

    // 10. Smart Tip
    const smartTip = budgetUsage > 50 ? "Tip: Limit non-essential shopping to stay under budget." : "Tip: Consider moving your current savings to a goal! 🎯";

    const allInsights = [
        { title: "Spending Insight", msg: comparisonMsg, icon: "trending-up", status: comparisonStatus },
        { title: "Budget Warning", msg: budgetMsg, icon: "alert-circle", status: budgetStatus },
        { title: "Top Category", msg: topCatMsg, icon: "pie-chart", status: "neutral" },
        { title: "Daily Average", msg: dailyAvgMsg, icon: "calendar", status: "neutral" },
        { title: "Saving Opportunity", msg: savingMsg, icon: "lightbulb", status: savingCat },
        { title: "Trend Insight", msg: trendMsg, icon: "activity", status: trendStatus },
        { title: "Prediction", msg: predictMsg, icon: "crystal-ball", status: predictStatus },
        { title: "Achievements", msg: noSpendMsg, icon: "trophy", status: "good" },
        { title: "Recurring Detection", msg: recurMsg, icon: "refresh-cw", status: "neutral" },
        { title: "Smart Tip", msg: smartTip, icon: "zap", status: "good" }
    ];

    insightsList.innerHTML = allInsights.map((insight, index) => `
        <div class="insight-card ${insight.status}" style="animation-delay: ${index * 0.1}s">
            <div class="flex justify-between items-start">
                <div class="insight-title">${insight.title}</div>
                <div class="insight-icon"><i data-lucide="${insight.icon}"></i></div>
            </div>
            <div class="insight-message">${insight.msg}</div>
        </div>
    `).join('');

    lucide.createIcons();
}

// --- CHARTS ---
function initCharts() {
    const catCanvas = document.getElementById('categoryChart');
    if (!catCanvas) return;

    Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
    Chart.defaults.color = state.theme === 'dark' ? '#9ca3af' : '#6b7280';

    if (categoryChart) categoryChart.destroy();
    categoryChart = new Chart(catCanvas.getContext('2d'), {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6', '#3b82f6', '#ef4444'], borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, cutout: '70%' }
    });

    const trendCanvas = document.getElementById('trendChart');
    if (!trendCanvas) return;

    if (trendChart) trendChart.destroy();
    trendChart = new Chart(trendCanvas.getContext('2d'), {
        type: 'line',
        data: { labels: [], datasets: [{ label: 'Spending Velocity', data: [], borderColor: '#6366f1', backgroundColor: 'rgba(99, 102, 241, 0.1)', fill: true, tension: 0.4 }] },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { display: false } }, x: { grid: { display: false } } } }
    });
}

function updateCharts(expenses) {
    if (!categoryChart || !trendChart) return;

    const cats = {};
    expenses.forEach(e => cats[e.category] = (cats[e.category] || 0) + e.amount);
    categoryChart.data.labels = Object.keys(cats);
    categoryChart.data.datasets[0].data = Object.values(cats);
    categoryChart.update();

    const last7Days = [...Array(7)].map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
    });

    const dailyData = last7Days.map(date => expenses.filter(e => e.date === date).reduce((sum, e) => sum + e.amount, 0));
    trendChart.data.labels = last7Days.map(d => new Date(d).toLocaleDateString(undefined, {weekday: 'short'}));
    trendChart.data.datasets[0].data = dailyData;
    trendChart.update();
}

function renderWaterChart() {
    const waterCanvas = document.getElementById('waterChart');
    if (!waterCanvas) return;

    const ctx = waterCanvas.getContext('2d');
    if (waterChart) waterChart.destroy();

    const dates = Object.keys(state.water).sort().slice(-7);
    const counts = dates.map(d => state.water[d].count);

    const bestDay = Math.max(...counts);
    const avgDay = counts.reduce((a,b) => a+b, 0) / (counts.length || 1);

    document.getElementById('bestHydrationDay').innerText = `Best: ${(bestDay/1000).toFixed(1)}L`;
    document.getElementById('avgHydration').innerText = `Avg: ${(avgDay/1000).toFixed(1)}L`;

    waterChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates.map(d => new Date(d).toLocaleDateString(undefined, {day: 'numeric', month: 'short'})),
            datasets: [{ label: 'Milliliters', data: counts, backgroundColor: '#3b82f6', borderRadius: 8 }]
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { callback: value => `${(value/1000).toFixed(1)}L` }
                }
            }
        }
    });
}

// --- UTILS ---
function syncStorage() {
    if (!state.user) return;
    const email = state.user.email;
    localStorage.setItem(`expenses_${email}`, JSON.stringify(state.expenses));
    localStorage.setItem(`bills_${email}`, JSON.stringify(state.bills));
    localStorage.setItem(`water_${email}`, JSON.stringify(state.water));
    localStorage.setItem(`budget_${email}`, state.budget.toString());
    localStorage.setItem(`goals_${email}`, JSON.stringify(state.goals));
}

function toggleTheme() {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', state.theme);
    document.body.setAttribute('data-theme', state.theme);
    updateThemeUI();
    if (categoryChart) {
        Chart.defaults.color = state.theme === 'dark' ? '#9ca3af' : '#6b7280';
        categoryChart.update();
        trendChart.update();
    }
}

function updateThemeUI() {
    const icon = document.getElementById('themeIcon');
    const text = document.getElementById('themeText');
    if (state.theme === 'dark') {
        icon.setAttribute('data-lucide', 'moon');
        text.innerText = 'Dark Mode';
    } else {
        icon.setAttribute('data-lucide', 'sun');
        text.innerText = 'Light Mode';
    }
    lucide.createIcons();
}

function exportToCSV() {
    let csv = 'Type,Date,Category,Description,Amount\n';
    state.expenses.forEach(e => csv += `Expense,${e.date},${e.category},"${e.description}",${e.amount}\n`);
    state.bills.forEach(b => csv += `Bill,Day ${b.day},${b.name},${b.paid ? 'Paid' : 'Unpaid'},${b.amount}\n`);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ExpensePro_Export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
}

// Modal Helpers
function openModal(type) {
    const modal = document.getElementById(`${type}Modal`);
    if (modal) modal.classList.add('active');
}

function closeModal(type) {
    const modal = document.getElementById(`${type}Modal`);
    if (modal) {
        modal.classList.remove('active');
        const form = document.getElementById(`${type}Form`);
        if (form) form.reset();
    }
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.style.display = 'none';
        tab.classList.remove('active');
    });
    
    const activeTab = document.getElementById(`${tabId}-tab`);
    if (activeTab) {
        activeTab.style.display = 'block';
        setTimeout(() => activeTab.classList.add('active'), 10);
    }
    
    document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));
    const activeLink = document.querySelector(`nav a[onclick*="'${tabId}'"]`);
    if (activeLink) activeLink.classList.add('active');
    
    const titles = { 
        'dashboard': 'Dashboard', 
        'expenses': 'Transactions', 
        'water': '<span class="text-gold">Smart Predictions 🔮</span>', 
        'bills': 'Bill Manager', 
        'reports': 'Insights' 
    };
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle) pageTitle.innerHTML = titles[tabId] || tabId;
    
    if (tabId === 'dashboard') {
        updateDashboard();
        renderGoals();
    }
    if (tabId === 'water') {
        renderBudgetModule();
    }
    if (tabId === 'reports') {
        renderReportsTab();
    }
    
    lucide.createIcons();
}

// --- REPORTS TAB LOGIC ---
function renderReportsTab() {
    const expenses = state.expenses;
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const monthlyExpenses = expenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const currentDay = new Date().getDate();
    const fixedWaterCost = currentDay * 10;
    const totalSpent = monthlyExpenses.reduce((s, e) => s + e.amount, 0) + fixedWaterCost;
    const budgetUsage = (totalSpent / state.budget) * 100;

    // 1. AI Summary Logic
    const summaryEl = document.getElementById('aiSummaryText');
    if (summaryEl) {
        let summary = `You have spent ₹${totalSpent.toLocaleString()} this month, which is ${Math.round(budgetUsage)}% of your ₹${state.budget.toLocaleString()} budget. `;
        if (budgetUsage > 90) summary += "⚠️ You are dangerously close to your limit. Stop all non-essential spending immediately.";
        else if (budgetUsage > 70) summary += "⚡ Your spending is high. Consider cutting back on dining and shopping to stay within budget.";
        else summary += "✅ Great job! You are managing your finances well. You're on track to save this month.";
        summaryEl.innerText = summary;
    }

    // 2. Budget vs Actual Progress
    const progressBar = document.getElementById('budgetProgressBar');
    const progressLabel = document.getElementById('budgetProgressLabel');
    const remainingLabel = document.getElementById('budgetRemainingLabel');
    if (progressBar) {
        progressBar.style.width = `${Math.min(budgetUsage, 100)}%`;
        if (budgetUsage > 90) progressBar.style.background = 'var(--danger)';
        else if (budgetUsage > 75) progressBar.style.background = 'var(--warning)';
        else progressBar.style.background = 'var(--grad-primary)';
    }
    if (progressLabel) progressLabel.innerText = `${Math.round(budgetUsage)}% Used`;
    if (remainingLabel) remainingLabel.innerText = `₹${Math.max(state.budget - totalSpent, 0).toLocaleString()} Left`;

    // 3. Highlights
    const dailySpending = {};
    monthlyExpenses.forEach(e => dailySpending[e.date] = (dailySpending[e.date] || 0) + e.amount);
    const sortedDays = Object.entries(dailySpending).sort((a,b) => b[1] - a[1]);
    document.getElementById('worstSpendingDay').innerText = sortedDays.length > 0 
        ? `₹${Math.round(sortedDays[0][1]).toLocaleString()}` : '--';

    const noSpendDays = currentDay - Object.keys(dailySpending).length;
    document.getElementById('bestSavingDay').innerText = noSpendDays > 0 
        ? `${noSpendDays} Days Free` : 'Keep Trying!';

    // 4. Detailed Insights Grid
    const insightsGrid = document.getElementById('reportsInsightsGrid');
    if (insightsGrid) {
        const topCat = Object.entries(monthlyExpenses.reduce((acc, e) => {
            acc[e.category] = (acc[acc.category] || 0) + e.amount;
            return acc;
        }, {})).sort((a,b) => b[1] - a[1])[0];

        const cards = [
            { title: "Budget Pulse", msg: `${Math.round(budgetUsage)}% capacity reached`, icon: "activity", status: budgetUsage > 80 ? 'danger' : 'good' },
            { title: "Top Drain", msg: topCat ? `${topCat[0]} is taking ₹${Math.round(topCat[1]).toLocaleString()}` : "No data", icon: "arrow-up-right", status: 'warning' },
            { title: "Saving Power", msg: `You've saved ₹${Math.max(state.budget - totalSpent, 0).toLocaleString()} so far`, icon: "piggy-bank", status: 'good' },
            { title: "Velocity", msg: `Spending ₹${Math.round(totalSpent/currentDay).toLocaleString()} / day`, icon: "zap", status: 'neutral' }
        ];

        insightsGrid.innerHTML = cards.map((c, i) => `
            <div class="insight-card ${c.status}" style="animation-delay: ${i * 0.1}s">
                <div class="flex justify-between items-start">
                    <div class="insight-title">${c.title}</div>
                    <div class="insight-icon"><i data-lucide="${c.icon}"></i></div>
                </div>
                <div class="insight-message">${c.msg}</div>
            </div>
        `).join('');
        lucide.createIcons();
    }

    // 5. Initialize/Update Report Charts
    initReportCharts(monthlyExpenses);
}

function initReportCharts(expenses) {
    // Weekly Trend Chart
    const trendCtx = document.getElementById('weeklyTrendChart').getContext('2d');
    if (weeklyTrendChart) weeklyTrendChart.destroy();
    
    const last7Days = [...Array(7)].map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
    });
    const trendData = last7Days.map(date => expenses.filter(e => e.date === date).reduce((s, e) => s + e.amount, 0));

    weeklyTrendChart = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: last7Days.map(d => new Date(d).toLocaleDateString(undefined, {weekday: 'short'})),
            datasets: [{
                label: 'Daily Spending',
                data: trendData,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    // Category Comparison Bar Chart
    const barCtx = document.getElementById('comparisonBarChart').getContext('2d');
    if (comparisonBarChart) comparisonBarChart.destroy();

    const cats = {};
    expenses.forEach(e => cats[e.category] = (cats[e.category] || 0) + e.amount);

    comparisonBarChart = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: Object.keys(cats),
            datasets: [{
                label: 'Amount by Category',
                data: Object.values(cats),
                backgroundColor: ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6'],
                borderRadius: 8
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

// --- GOALS LOGIC ---
function addGoalPrompt() {
    const name = prompt('What are you saving for? (e.g., MacBook, Trip)');
    const target = parseFloat(prompt('Target Amount (₹):'));
    if (name && !isNaN(target)) {
        state.goals.push({ id: Date.now(), name, target, current: 0 });
        syncStorage();
        renderGoals();
        showToast(`Goal "${name}" added! 🚀`, 'success');
    }
}

function renderGoals() {
    const list = document.getElementById('goalsList');
    if (!list) return;

    if (state.goals.length === 0) {
        list.innerHTML = `
            <div class="card">
                <div class="card-title">No goals set yet</div>
                <p class="text-muted">Start saving for your dreams!</p>
            </div>`;
        return;
    }

    // Calculate current savings (Simplified: current savings = budget - totalSpent this month, or a dedicated portion)
    // For this demo, let's just let users update progress manually or link it to "Remaning Budget"
    
    list.innerHTML = state.goals.map(goal => {
        const progress = Math.min((goal.current / goal.target) * 100, 100);
        return `
            <div class="card" onclick="updateGoalProgress(${goal.id})">
                <div class="card-title">${goal.name}</div>
                <div class="card-value">₹${goal.current.toLocaleString()} <span style="font-size: 0.8rem; color: var(--text-muted);">/ ₹${goal.target.toLocaleString()}</span></div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progress}%"></div>
                </div>
                <div class="card-trend">${Math.round(progress)}% complete</div>
            </div>
        `;
    }).join('');
}

function updateGoalProgress(id) {
    const goal = state.goals.find(g => g.id === id);
    if (goal) {
        const amount = parseFloat(prompt(`Add contribution to "${goal.name}":`, '0'));
        if (!isNaN(amount)) {
            goal.current += amount;
            syncStorage();
            renderGoals();
            if (goal.current >= goal.target) {
                showToast(`Congratulations! You reached your goal: ${goal.name} 🎉`, 'success');
            }
        }
    }
}

// --- TOAST LOGIC ---
function showToast(message, type = 'primary') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: 'check-circle',
        warning: 'alert-triangle',
        danger: 'alert-octagon',
        primary: 'info'
    };
    
    toast.innerHTML = `
        <i data-lucide="${icons[type]}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    lucide.createIcons();
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

// --- OCR MOCKUP LOGIC ---
function mockOCR() {
    const modal = document.getElementById('ocrModal');
    modal.classList.add('active');
    document.getElementById('ocrLoading').style.display = 'block';
    document.getElementById('ocrResult').style.display = 'none';

    setTimeout(() => {
        document.getElementById('ocrLoading').style.display = 'none';
        document.getElementById('ocrResult').style.display = 'block';
        lucide.createIcons();
    }, 2500);
}

function confirmOCR() {
    const amount = 350;
    const category = 'Food';
    const date = new Date().toISOString().split('T')[0];
    const location = 'Starbucks';
    const desc = 'Coffee (OCR Scanned)';

    state.expenses.push({ id: Date.now(), amount, category, date, location, description: desc });
    syncStorage();
    document.getElementById('ocrModal').classList.remove('active');
    renderExpenses();
    updateDashboard();
    showToast('Transaction added via AI Scanner! ☕', 'success');
}

// --- INVOICE LOGIC ---
function showInvoice(id) {
    const bill = state.bills.find(b => b.id === id);
    if (!bill) return;

    // Populate Data
    document.getElementById('invoiceBillName').innerText = bill.name;
    document.getElementById('invoiceAmount').innerText = `₹${bill.amount.toLocaleString()}`;
    document.getElementById('invoiceTotal').innerText = `₹${bill.amount.toLocaleString()}`;
    document.getElementById('invoiceDate').innerText = new Date().toLocaleDateString('en-IN', {day: '2-digit', month: 'long', year: 'numeric'});
    
    // Status Logic
    const stamp = document.getElementById('invoiceStatusStamp');
    const payBtn = document.getElementById('invoicePayBtn');
    
    if (bill.paid) {
        stamp.innerText = "PAID";
        stamp.className = "status-stamp paid";
        payBtn.style.display = "none";
    } else {
        stamp.innerText = "UNPAID";
        stamp.className = "status-stamp";
        payBtn.style.display = "flex";
        payBtn.onclick = () => {
            toggleBillStatus(id);
            showInvoice(id);
            showToast(`Bill "${bill.name}" marked as Paid!`, 'success');
        };
    }

    openModal('invoice');
    lucide.createIcons();
}

async function shareReport() {
    const summary = document.getElementById('aiSummaryText').innerText;
    const shareData = {
        title: 'ExpensePro Financial Report',
        text: `My AI Financial Analysis: ${summary}`,
        url: window.location.href
    };

    try {
        if (navigator.share) {
            await navigator.share(shareData);
            showToast('Report shared successfully! 🚀', 'success');
        } else {
            // Fallback for browsers that don't support Web Share API
            navigator.clipboard.writeText(shareData.text);
            showToast('Analysis copied to clipboard! 📋', 'success');
        }
    } catch (err) {
        console.error('Share failed:', err);
    }
}

async function shareInvoice() {
    const billName = document.getElementById('invoiceBillName').innerText;
    const amount = document.getElementById('invoiceAmount').innerText;
    const shareData = {
        title: `Receipt: ${billName}`,
        text: `Shared Receipt from ExpensePro\nBill: ${billName}\nAmount: ${amount}`,
        url: window.location.href
    };

    try {
        if (navigator.share) {
            await navigator.share(shareData);
            showToast('Receipt shared! 📲', 'success');
        } else {
            navigator.clipboard.writeText(shareData.text);
            showToast('Receipt details copied! 📋', 'success');
        }
    } catch (err) {
        console.error('Share failed:', err);
    }
}

function animateValue(id, start, end, duration, prefix = '₹') {
    const obj = document.getElementById(id);
    if (!obj) return;
    
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const value = Math.floor(progress * (end - start) + start);
        obj.innerText = `${prefix}${value.toLocaleString()}`;
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}
