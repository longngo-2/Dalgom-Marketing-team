(() => {
  const island = document.getElementById("app");
  const nav = document.getElementById("workspace-nav");
  const panel = document.getElementById("workspace-panel");
  const title = document.getElementById("workspace-title");
  const scroll = document.getElementById("workspace-scroll");
  const commands = document.getElementById("workspace-commands");
  const market = document.getElementById("workspace-market");
  const menu = document.getElementById("workspace-menu");
  const poster = document.getElementById("workspace-poster");
  const tabs = {
    "#giao-viec": commands,
    "#noi-dung": document.getElementById("workspace-weekly"),
    "#ban-tin": market,
    "#poster": poster,
    "#menu": menu
  };
  const homeLink = nav.querySelector('[href="#dao"]');

  const role = document.getElementById("workspace-role");
  const chat = document.getElementById("workspace-chat");
  for (const [value, name] of Object.entries(window.dalgomChatRoles || {})) {
    role.add(new Option(name, value));
  }

  function mountChat(draft) {
    chat.replaceChildren();
    if (!window.mountDalgomChat) {
      chat.textContent = "Chưa tải được phần giao việc. Hãy tải lại webapp.";
      return;
    }
    window.mountDalgomChat(chat, role.value, { draft });
  }
  role.addEventListener("change", () => mountChat());

  const marketState = document.getElementById("market-state");
  const reports = document.getElementById("market-reports");
  const refresh = document.getElementById("market-refresh");
  let marketRequest = false;
  let reportVersion = "";
  let retry;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function openInsight(question) {
    role.value = "insight";
    mountChat(question);
    location.hash = "giao-viec";
  }

  function renderSources(item) {
    const details = element("details");
    details.append(element("summary", "Nguồn"));
    for (const source of item.sources || []) {
      let url;
      try { url = new URL(source.url); } catch { continue; }
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      const row = element("div", "", "market-source");
      const copy = element("button", "Sao chép liên kết");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(url.href);
          copy.textContent = "Đã sao chép";
        } catch {
          const field = element("input");
          field.readOnly = true;
          field.value = url.href;
          field.setAttribute("aria-label", "Liên kết nguồn");
          copy.replaceWith(field);
          field.select();
        }
      });
      const title = source.title || source.name || url.hostname;
      row.append(element("span", [title, source.date, source.source].filter(Boolean).join(" · ")), copy);
      details.append(row);
    }
    return details.children.length > 1 ? details : null;
  }

  function renderMarket(history, latest) {
    const opened = new Set([...reports.querySelectorAll(".market-day[open]")].map(day => day.dataset.date));
    if (reports.dataset.latest !== history[0]?.date && history[0]) opened.add(history[0].date);
    reports.dataset.latest = history[0]?.date || "";
    reports.replaceChildren();
    for (const report of history) {
      const day = element("details", "", "market-day");
      day.dataset.date = report.date;
      day.open = opened.has(report.date);
      const date = report.date.split("-").reverse().join("/");
      day.append(element("summary", date + (report.date === latest?.date ? " · Mới nhất" : "")));
      if (report.summary) day.append(element("p", report.summary));
      const list = element("ul", "", "market-items");
      for (const item of report.items) {
        const card = element("li", "", "market-item");
        card.append(element("h2", item.title));
        if (item.region) card.append(element("small", item.region));
        if (item.signal) card.append(element("p", item.signal));
        if (item.short_action || item.action) {
          const action = element("p", "Gợi ý cho Dalgom · " + (item.short_action || item.action));
          card.append(action);
        }
        const sources = renderSources(item);
        if (sources) card.append(sources);
        const ask = element("button", "Hỏi Gấu Insight");
        ask.type = "button";
        ask.addEventListener("click", () => openInsight(
          "Phân tích tín hiệu “" + item.title + "” trong bản tin " + date +
          " và đề xuất một thử nghiệm phù hợp cho dalgom coffee. Tín hiệu đã ghi nhận: " + (item.signal || "")
        ));
        card.append(ask);
        list.append(card);
      }
      day.append(list);
      reports.append(day);
    }
  }

  async function loadMarket() {
    if (marketRequest) return;
    clearTimeout(retry);
    marketRequest = true;
    refresh.disabled = true;
    try {
      const response = await fetch("/api/insight/daily", { cache: "no-store" });
      if (response.status === 401) throw Error("Phiên đã hết hạn. Hãy tải lại và đăng nhập.");
      if (!response.ok) throw Error("Chưa tải được bản tin. Hãy thử lại.");
      const data = await response.json();
      const history = Array.isArray(data.history) ? data.history : [];
      const version = JSON.stringify([history, data.report?.date]);
      if (reportVersion !== version) {
        renderMarket(history, data.report);
        reportVersion = version;
      }
      marketState.textContent = data.error || (data.stale ? "Đang chờ bản tin mới." : "Bản tin Gấu Insight");
      if (!history.length) marketState.textContent = data.checking ? "Đang tải bản tin…" : (data.error || "Chưa có bản tin.");
      if (data.checking && !market.hidden) retry = setTimeout(loadMarket, 3500);
    } catch (error) {
      marketState.textContent = error.message;
    } finally {
      marketRequest = false;
      refresh.disabled = false;
    }
  }
  refresh.addEventListener("click", loadMarket);

  const scanForm = document.getElementById("market-scan");
  const scope = document.getElementById("market-scope");
  const scanState = document.getElementById("market-scan-state");
  const scanResult = document.getElementById("market-scan-result");
  const scanQueries = {
    hanoi: "Thị trường Hà Nội đang promote món đồ uống nào? Rà các tin món mới và ưu đãi.",
    korea: "Xu hướng đồ uống Hàn Quốc: thị trường đang promote món nào?",
    competitors: "So sánh đối thủ Phê La, MONO Coffee Lab và SOLUS: menu, món mới, ưu đãi và nguồn đã kiểm tra.",
  };

  function sendToWeekly(sources) {
    const brief = document.getElementById("weekly-form").elements.brief;
    const old = brief.value.trim();
    const remaining = brief.maxLength - old.length - (old ? 2 : 0);
    if (remaining < 100) {
      scanState.textContent = 'Brief tuần đã gần đầy. Hãy rút gọn rồi thêm kết quả nghiên cứu.';
      return;
    }
    const summary = sources.slice(0, 2).map(item => [item.title, item.source, item.date].filter(Boolean).join(" · ")).join("; ");
    const addition = 'Tham khảo tín hiệu đã quét: ' + summary + '. Chọn một hướng thử nghiệm với món hiện có của dalgom coffee.';
    brief.value = [old, addition.slice(0, remaining)].filter(Boolean).join("\n\n");
    location.hash = "noi-dung";
  }

  scanForm.onsubmit = async event => {
    event.preventDefault();
    const button = scanForm.querySelector('[type="submit"]');
    if (button.disabled || !Object.hasOwn(scanQueries, scope.value)) return;
    button.disabled = scope.disabled = true;
    scanResult.hidden = true;
    scanState.textContent = 'Gấu Insight đang kiểm tra nguồn công khai…';
    try {
      let response;
      const answer = await window.dalgomAsk("insight", scanQueries[scope.value], {
        scan: scope.value, onResult: data => { response = data; }
      });
      const sources = Array.isArray(response?.sources) ? response.sources : [];
      scanResult.replaceChildren(element("div", answer, "market-scan-answer"));
      const details = renderSources({sources});
      if (details) {
        details.open = true;
        const use = element("button", "Đưa vào brief tuần");
        use.type = "button";
        use.onclick = () => sendToWeekly(sources);
        scanResult.append(details, use);
      }
      scanState.textContent = sources.length
        ? sources.length + ' nguồn để đối chiếu' + (response.checked_at ? ' · quét lúc ' + response.checked_at : '')
        : 'Đã quét. Chưa có nguồn công khai đủ rõ.';
      scanResult.hidden = false;
    } catch (error) {
      scanState.textContent = error.message;
    } finally {
      button.disabled = scope.disabled = false;
    }
  };

  const menuQuery = document.getElementById("menu-search");
  const menuFilters = document.getElementById("menu-filters");
  const menuStatus = document.getElementById("menu-status");
  const menuResults = document.getElementById("menu-results");
  const menuPrice = new Intl.NumberFormat("vi-VN", {style: "currency", currency: "VND"});
  let menuGroups, menuLoading = false, selectedGroup = "";
  const normalize = value => value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d").trim();

  function renderMenu() {
    if (!menuGroups) return;
    const query = normalize(menuQuery.value);
    menuResults.replaceChildren();
    let count = 0;
    for (const group of menuGroups) {
      if (selectedGroup && group.name !== selectedGroup) continue;
      const items = group.items.filter(item => normalize(item.name + " " + group.name).includes(query));
      if (!items.length) continue;
      count += items.length;
      const section = element("section", "", "menu-group");
      const list = element("ul");
      for (const item of items) {
        const row = element("li");
        row.append(element("span", item.name), element("strong", menuPrice.format(item.price)));
        list.append(row);
      }
      section.append(element("h2", group.name), list);
      menuResults.append(section);
    }
    menuStatus.textContent = count ? count + " món · Giá theo bảng menu của quán" : "Chưa tìm thấy món phù hợp.";
  }
  menuQuery.addEventListener("input", renderMenu);

  async function loadMenu() {
    if (menuGroups || menuLoading) return;
    menuLoading = true;
    menuStatus.textContent = 'Đang tải menu…';
    try {
      const response = await fetch("/api/shop/menu", {cache: "no-store"});
      if (!response.ok) throw Error("Chưa tải được menu. Bạn có thể xem bảng menu gốc bên dưới.");
      const data = await response.json();
      menuGroups = data.groups;
      for (const name of ["", ...menuGroups.map(group => group.name)]) {
        const button = element("button", name || "Tất cả");
        button.type = "button";
        button.setAttribute("aria-pressed", String(name === selectedGroup));
        button.onclick = () => {
          selectedGroup = name;
          for (const chip of menuFilters.querySelectorAll("button")) chip.setAttribute("aria-pressed", String(chip === button));
          renderMenu();
        };
        menuFilters.append(button);
      }
      renderMenu();
    } catch (error) {
      menuStatus.textContent = error.message;
    } finally { menuLoading = false; }
  }

  function showPage(moveFocus = false) {
    const hash = location.hash;
    const active = Object.hasOwn(tabs, hash) ? tabs[hash] : null;
    const wasOpen = !panel.hidden;
    panel.hidden = !active;
    if (wasOpen !== Boolean(active)) island.inert = Boolean(active);
    document.body.classList.toggle("workspace-open", Boolean(active));
    for (const pane of Object.values(tabs)) pane.hidden = pane !== active;
    for (const link of nav.querySelectorAll("a")) {
      if (link === (active ? nav.querySelector('a[href="' + hash + '"]') : homeLink)) {
        link.setAttribute("aria-current", "page");
        if (active) title.textContent = link.dataset.title || link.textContent;
      } else link.removeAttribute("aria-current");
    }
    if (active === commands && !chat.childElementCount) mountChat();
    if (active === market) loadMarket();
    else clearTimeout(retry);
    if (active === menu) loadMenu();
    if (active === poster && !poster.hasAttribute("src")) poster.src = "/studio?embed=1";
    scroll.scrollTop = 0;
    if (moveFocus && active) title.focus({ preventScroll: true });
    if (moveFocus && !active && wasOpen) homeLink.focus();
  }
  window.addEventListener("hashchange", () => showPage(true));
  showPage();
})();
