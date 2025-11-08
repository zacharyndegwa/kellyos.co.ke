
// Shared JS: responsive sidebar, coordinated tabs, chart initialization, and realtime fallback
(function(){
    // Tab coordination system
    class TabSystem {
        constructor() {
            this.channel = new BroadcastChannel('kelly-os-sync');
            this.moduleStates = new Map();
            this.eventListeners = new Map();
            this.activeModule = location.pathname.split('/').pop().replace('.html', '');
            this.init();
        }

        init() {
            // Initialize tab handling once DOM is ready
            document.addEventListener('DOMContentLoaded', () => {
                this.setupTabs();
                this.setupViewToggles();
                this.setupFilters();
                this.setupModuleSync();
                this.setupNotifications();
                
                // Initialize cross-module listeners
                this.initCRMListeners();
                this.initFinanceListeners();
                this.initProjectListeners();
                this.initHRListeners();
                this.initInventoryListeners();
            });
        }

        setupTabs() {
            const tabs = document.querySelectorAll('.tab');
            const contents = document.querySelectorAll('.tab-content');
            const pageId = this.activeModule;

            // Restore active tab state
            const activeTabId = localStorage.getItem(`activeTab_${pageId}`);
            if (activeTabId) {
                tabs.forEach(tab => {
                    if (tab.getAttribute('data-tab') === activeTabId) {
                        this.activateTab(tab, contents);
                    }
                });
            }

            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    this.activateTab(tab, contents);
                    // Save state
                    localStorage.setItem(`activeTab_${pageId}`, tab.getAttribute('data-tab'));
                });
            });
        }

        setupViewToggles() {
            const viewToggles = document.querySelectorAll('.view-toggle .toggle-option');
            const pageId = location.pathname.split('/').pop() || 'index.html';

            // Restore view state
            const activeView = localStorage.getItem(`activeView_${pageId}`);
            if (activeView) {
                viewToggles.forEach(toggle => {
                    if (toggle.getAttribute('data-view') === activeView) {
                        this.activateViewToggle(toggle);
                    }
                });
            }

            viewToggles.forEach(toggle => {
                toggle.addEventListener('click', () => {
                    this.activateViewToggle(toggle);
                    // Save state
                    localStorage.setItem(`activeView_${pageId}`, toggle.getAttribute('data-view'));
                });
            });
        }

        setupFilters() {
            const filterChips = document.querySelectorAll('.filter-chip');
            const pageId = location.pathname.split('/').pop() || 'index.html';

            // Restore filter state
            const activeFilter = localStorage.getItem(`activeFilter_${pageId}`);
            if (activeFilter) {
                filterChips.forEach(chip => {
                    if (chip.getAttribute('data-filter') === activeFilter) {
                        this.activateFilter(chip);
                    }
                });
            }

            filterChips.forEach(chip => {
                chip.addEventListener('click', () => {
                    this.activateFilter(chip);
                    // Save state
                    localStorage.setItem(`activeFilter_${pageId}`, chip.getAttribute('data-filter'));
                });
            });
        }

        activateTab(selectedTab, contents) {
            const tabs = document.querySelectorAll('.tab');
            tabs.forEach(tab => tab.classList.remove('active'));
            selectedTab.classList.add('active');

            contents.forEach(content => content.classList.remove('active'));
            const targetId = `${selectedTab.getAttribute('data-tab')}-tab`;
            const targetContent = document.getElementById(targetId);
            if (targetContent) targetContent.classList.add('active');

            // Broadcast tab change to other open windows
            this.broadcastStateChange('tabChange', {
                page: location.pathname,
                tabId: selectedTab.getAttribute('data-tab')
            });
        }

        activateViewToggle(selectedToggle) {
            const toggles = selectedToggle.parentElement.querySelectorAll('.toggle-option');
            toggles.forEach(t => t.classList.remove('active'));
            selectedToggle.classList.add('active');

            // Update view class on container if needed
            const container = document.querySelector('.files-grid, .transactions-list');
            if (container) {
                container.className = container.className.replace(/view-\w+/, '');
                container.classList.add(`view-${selectedToggle.getAttribute('data-view')}`);
            }
        }

        activateFilter(selectedChip) {
            const chips = selectedChip.parentElement.querySelectorAll('.filter-chip');
            chips.forEach(c => c.classList.remove('active'));
            selectedChip.classList.add('active');
        }

        setupModuleSync() {
            this.channel.onmessage = (event) => {
                const { type, data } = event.data;
                this.handleModuleEvent(type, data);
            };
        }

        setupNotifications() {
            const notificationSystem = {
                show: (message, type = 'info') => {
                    const notification = document.createElement('div');
                    notification.className = `notification ${type}`;
                    notification.textContent = message;
                    document.body.appendChild(notification);
                    setTimeout(() => notification.remove(), 5000);
                }
            };
            window.notify = notificationSystem.show;
        }

        handleModuleEvent(type, data) {
            const handlers = this.eventListeners.get(type) || [];
            handlers.forEach(handler => handler(data));

            // Update UI based on event type
            switch (type) {
                case 'customerUpdate':
                    this.updateCustomerRelatedUI(data);
                    break;
                case 'transactionCreated':
                    this.updateFinanceUI(data);
                    break;
                case 'taskUpdated':
                    this.updateTaskRelatedUI(data);
                    break;
                case 'stockUpdate':
                    this.updateInventoryUI(data);
                    break;
            }
        }

        // Module-specific event handlers
        initCRMListeners() {
            this.on('customerUpdate', data => {
                this.updateRelatedModules('crm', data);
                window.notify(`Customer ${data.name} profile updated`);
            });
        }

        initFinanceListeners() {
            this.on('transactionCreated', data => {
                this.updateRelatedModules('finance', data);
                window.notify(`New transaction recorded: ${data.amount}`);
            });
        }

        initProjectListeners() {
            this.on('taskUpdated', data => {
                this.updateRelatedModules('projects', data);
                window.notify(`Task "${data.name}" updated to ${data.status}`);
            });
        }

        initHRListeners() {
            this.on('attendanceUpdate', data => {
                this.updateRelatedModules('hr', data);
            });
        }

        initInventoryListeners() {
            this.on('stockUpdate', data => {
                this.updateRelatedModules('inventory', data);
                if (data.quantity <= data.threshold) {
                    window.notify(`Low stock alert: ${data.itemName}`, 'warning');
                }
            });
        }

        // Event system
        on(eventName, handler) {
            if (!this.eventListeners.has(eventName)) {
                this.eventListeners.set(eventName, []);
            }
            this.eventListeners.get(eventName).push(handler);
        }

        emit(eventName, data) {
            this.channel.postMessage({
                type: eventName,
                data: {
                    ...data,
                    timestamp: Date.now(),
                    module: this.activeModule
                }
            });
        }

        // UI update functions
        updateCustomerRelatedUI(data) {
            // Update invoices
            const invoicesList = document.querySelector('.invoices-list');
            if (invoicesList) {
                // Update invoice items
                this.emit('invoicesUpdate', { customerId: data.id });
            }

            // Update accounts
            const accountsView = document.querySelector('.accounts-view');
            if (accountsView) {
                // Update account balance
                this.emit('accountsUpdate', { customerId: data.id });
            }
        }

        updateFinanceUI(data) {
            // Update financial charts
            const charts = {
                revenue: document.getElementById('revenueChart'),
                expenses: document.getElementById('expensesChart'),
                profit: document.getElementById('profitChart')
            };

            if (charts.revenue) {
                this.emit('chartsUpdate', data);
            }
        }

        updateTaskRelatedUI(data) {
            // Update project progress
            const progressBars = document.querySelectorAll('.project-progress');
            if (progressBars.length) {
                this.emit('progressUpdate', data);
            }

            // Update calendar
            const calendar = document.querySelector('.calendar-grid');
            if (calendar) {
                this.emit('calendarUpdate', data);
            }
        }

        updateInventoryUI(data) {
            // Update stock levels
            const stockTable = document.querySelector('.stock-table');
            if (stockTable) {
                this.emit('stockLevelsUpdate', data);
            }
        }

        // Core module update functions
        updateRelatedModules(sourceModule, data) {
            const moduleConnections = {
                'crm': ['invoices', 'accounting', 'inventory'],
                'finance': ['reports', 'analytics', 'accounts'],
                'projects': ['calendar', 'hr', 'tasks'],
                'hr': ['projects', 'payroll', 'analytics'],
                'inventory': ['reports', 'analytics', 'sales']
            };

            const modulesToUpdate = moduleConnections[sourceModule] || [];
            modulesToUpdate.forEach(module => {
                this.emit(`${module}Update`, data);
            });
        }

        broadcastStateChange(type, data) {
            this.emit('stateChange', { type, data });
        }
    }

    // Initialize the tab system
    const tabSystem = new TabSystem();
  // Sidebar behavior
  document.addEventListener('DOMContentLoaded', function(){
    const sidebar = document.querySelector('.sidebar');
    const menuBtn = document.querySelector('.menu-btn');
    const navItems = document.querySelectorAll('.nav-item');

    let backdrop = document.querySelector('.backdrop');
    if(!backdrop){ backdrop = document.createElement('div'); backdrop.className='backdrop'; document.body.appendChild(backdrop); }

    function openSidebar(){ sidebar.classList.add('active'); backdrop.classList.add('active'); document.documentElement.classList.add('no-scroll'); document.body.classList.add('no-scroll'); }
    function closeSidebar(){ sidebar.classList.remove('active'); backdrop.classList.remove('active'); document.documentElement.classList.remove('no-scroll'); document.body.classList.remove('no-scroll'); }

    if(menuBtn){ menuBtn.addEventListener('click', ()=> sidebar.classList.contains('active')? closeSidebar(): openSidebar() ); }
    backdrop.addEventListener('click', closeSidebar);
    navItems.forEach(item=> item.addEventListener('click', ()=> { if(window.innerWidth<=1024) closeSidebar(); }));
    document.addEventListener('keydown', e=> { if(e.key==='Escape' || e.key==='Esc') closeSidebar(); });

    // time filter selection
    const filterOptions = document.querySelectorAll('.filter-option');
    filterOptions.forEach(option=> option.addEventListener('click', function(){ filterOptions.forEach(opt=>opt.classList.remove('active')); this.classList.add('active'); }));
  });

  // Chart support: if canvases exist, load Chart.js and start charts
  function loadScript(src, cb){
    const s = document.createElement('script'); s.src = src; s.onload = cb; s.onerror = cb; document.head.appendChild(s);
  }

  const hasCharts = document.querySelectorAll('canvas[id$="Chart"]').length > 0 || document.getElementById('monthlyTrendsChart') || document.getElementById('yearlyKPIsChart');
  if(!hasCharts) return;

  loadScript('https://cdn.jsdelivr.net/npm/chart.js', function(){
    // small helper functions
    function createLineChart(ctx,label,color){
      return new Chart(ctx,{ type:'line', data:{ labels:[], datasets:[{ label:label, data:[], borderColor:color, backgroundColor:color+'33', fill:true, tension:0.2, pointRadius:0 }]}, options:{ responsive:true, maintainAspectRatio:false, animation:false, plugins:{legend:{display:true}}, scales:{ x:{type:'category', ticks:{maxRotation:0}}, y:{beginAtZero:true}} } });
    }

    function pushData(chart,val){ const now=new Date(); const time=now.toLocaleTimeString(); chart.data.labels.push(time); chart.data.datasets[0].data.push(val); if(chart.data.labels.length>60){ chart.data.labels.shift(); chart.data.datasets[0].data.shift(); } chart.update('none'); }

    const userCanvas = document.getElementById('userGrowthChart');
    const engagementCanvas = document.getElementById('engagementChart');
    const monthlyCanvas = document.getElementById('monthlyTrendsChart');
    const yearlyCanvas = document.getElementById('yearlyKPIsChart');
    if(!userCanvas && !engagementCanvas && !monthlyCanvas && !yearlyCanvas) return;

    const userChart = userCanvas? createLineChart(userCanvas.getContext('2d'),'Users','#6C5CE7') : null;
    const engagementChart = engagementCanvas? createLineChart(engagementCanvas.getContext('2d'),'Engagement','#00B894') : null;
    const monthlyChart = monthlyCanvas? createLineChart(monthlyCanvas.getContext('2d'),'Monthly','#FDCB6E') : null;
    const yearlyChart = yearlyCanvas? createLineChart(yearlyCanvas.getContext('2d'),'Yearly','#74b9ff') : null;

    const WS_URL=''; // configure if needed
    function startSim(){ console.log('Realtime charts: using simulated data'); setInterval(()=>{ if(userChart) pushData(userChart,Math.floor(100+Math.random()*200)); if(engagementChart) pushData(engagementChart,Math.floor(Math.random()*100)); if(monthlyChart) pushData(monthlyChart,Math.floor(500+Math.random()*500)); if(yearlyChart) pushData(yearlyChart,Math.floor(5000+Math.random()*2000)); },1000); }

    if(WS_URL){ try{ const ws=new WebSocket(WS_URL); ws.onopen=()=>console.log('Realtime charts: websocket connected'); ws.onmessage=(evt)=>{ try{ const msg=JSON.parse(evt.data); if(msg.user!=null && userChart) pushData(userChart,msg.user); if(msg.engagement!=null && engagementChart) pushData(engagementChart,msg.engagement); if(msg.monthly!=null && monthlyChart) pushData(monthlyChart,msg.monthly); if(msg.yearly!=null && yearlyChart) pushData(yearlyChart,msg.yearly); }catch(e){console.warn('Realtime charts: invalid message',e);} }; ws.onclose=()=>{ console.log('Realtime charts: websocket closed - falling back to simulated'); startSim(); }; ws.onerror=(e)=>{ console.warn('Realtime charts: websocket error',e); ws.close(); }; }catch(e){ console.warn('Realtime charts: websocket init failed',e); startSim(); } } else startSim();
  });
})();
