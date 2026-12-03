(() => {
  const form = document.getElementById("weekly-form");
  const result = document.getElementById("weekly-result");
  const status = document.getElementById("weekly-status");
  const submit = form.querySelector('[type="submit"]');
  const key = "dalgom-weekly-content-v1";
  const signature = "🐻 dalgom coffee | 달콤한 하루\n📍 61 Nguyễn Hy Quang, Đống Đa, Hà Nội\n⏰ 7:00 – 23:00 mỗi ngày";
  const hashtags = "#dalgomcoffee #달곰 #달콤한하루";
  const brand = "Giọng nhà Gấu: gần gũi như bạn cùng fandom, tinh tế, câu ngắn, gọi ‘cả nhà’ hoặc ‘các bạn’, xưng ‘tụi mình’ hoặc ‘nhà Gấu’. " +
    "Ngọt ngào, tôn trọng fandom. Không dùng ‘quý khách’, giọng giật tít hay nhiều emoji. Tên quán viết thường dalgom coffee. " +
    "Ba chủ đề: Sweet Daily (cà phê và góc chill); Esport Home (tinh thần xem chung, tôn trọng đối thủ); K-pop Corner (bias, playlist, tình bạn fandom). " +
    "Hình ảnh tự chụp: màu kem, đỏ đô, nắng ấm, quầy gạch trắng, không dùng ảnh/logo đội tuyển, idol hoặc mặt khách khi chưa có quyền. " +
    "Không công bố giá, ưu đãi, lịch sự kiện, lời hứa, giờ hay địa chỉ trong thân bài. Chữ ký có địa chỉ và giờ từ hồ sơ quán sẽ được app thêm riêng.";
  const library = {
    drink: [
      ["Một nhịp chậm ở quầy", "Có những buổi mình chỉ cần nghe tiếng đá chạm ly, rồi ngồi yên một chút.\n\nNếu ngang qua Nguyễn Hy Quang, ghé nhà Gấu cho ngày bớt vội nha.", "Bạn thích ngồi ở quầy hay chọn một góc cạnh cửa kính?", ["Cận tiếng đá chạm ly ở quầy", "Tay đưa ly qua mặt quầy gạch trắng", "Ly đặt cạnh cửa kính, chừa chỗ cho chữ"], "Một nhịp chậm"],
      ["Một ly mang đi, một chút thong thả", "Có hôm lịch kín, mình vẫn chừa vài phút để cầm một ly cà phê và đi chậm hơn.\n\nHẹn mấy bạn ở quầy, trước khi chạy tiếp việc của ngày.", "Nếu có mười phút cho mình, bạn sẽ dành để làm gì?", ["Quay cửa quán từ vỉa hè", "Cận tay nhận ly ở quầy", "Bóng nắng lướt qua ly khi bước ra cửa"], "Chừa vài phút cho mình"],
      ["Âm thanh của một ly cà phê", "Tiếng pha cà phê là một trong những thứ tụi mình nghe mãi vẫn thấy vui.\n\nLần tới ghé quầy, thử để ý xem bạn thích nhất âm thanh nào nha.", "Kể nhà Gấu một âm thanh khiến bạn thấy dễ chịu.", ["Cận dụng cụ pha đặt trên quầy", "Giữ tiếng thật khi rót cà phê", "Chụp ly hoàn thiện với ánh sáng ấm"], "Nghe quầy kể chuyện"]
    ],
    space: [
      ["Chiếc ghế cạnh cửa kính", "Tụi mình thích góc cạnh cửa kính vì chỉ cần ngồi xuống là đã có chuyện để ngắm. Đường đi qua, nắng đi qua, còn mình cứ ngồi thêm chút cũng được.\n\nGhé nhà Gấu rồi chọn góc bạn thích nha.", "Bạn hay chọn ghế sát cửa hay bàn phía trong?", ["Toàn cảnh kính trước quán", "Cận băng ghế nệm đỏ và bóng nắng", "Ly cà phê trên bàn, giữ khung hình thoáng"], "Góc của bạn là đâu?"],
      ["Một mảng đỏ quen", "Cái ghế đỏ, ánh đèn ấm, rồi cái câu quen trên cửa kính. Có mấy chi tiết nhỏ nhìn riết thành thân.\n\nNếu có một góc ở nhà Gấu khiến bạn nhớ, tụi mình muốn nghe đó.", "Kể tên một chi tiết bạn nhớ khi ghé quán.", ["Cận đường viền đỏ ở góc quán", "Đổi góc từ ghế sang mặt kính", "Khung rộng quầy gạch và nệm đỏ"], "Mấy chi tiết thành thân"],
      ["Coffee. Culture. Conversation.", "Tụi mình thích ba chữ trên kính vì nghe giống một buổi ghé quán. Gọi ly gì đó, gặp bạn, rồi nói chuyện quên giờ.\n\nCuối tuần này, mình rủ ai ngồi xuống cùng đây?", "Gửi bài này cho người bạn lâu rồi chưa gặp.", ["Quay dòng chữ có sẵn trên kính", "Hai chiếc ly trên bàn, chỉ quay tay", "Góc ngồi ấm với tông kem và đỏ đô"], "Hẹn nhau nói chuyện"]
    ],
    fans: [
      ["Chuyện xem chung", "Có những pha hay đến mức xem xong phải quay sang tìm người bàn tiếp. Tụi mình mê nhất cái cảm giác đó, dù mỗi người cổ vũ một đội.\n\nNếu gặp nhau ở nhà Gấu, kể tụi mình nghe bạn nhớ pha nào nhất nha.", "Pha nào làm bạn bật dậy khỏi ghế?", ["Tay đặt hai chiếc ly cạnh nhau", "Góc màn hình của quán với màn hình tắt", "Cận nét ghi chú ‘GG WP’ viết tay"], "Xem xong còn muốn bàn"],
      ["Bài hát kéo bạn vào fandom", "Nhà Gấu có một câu hỏi nhỏ cho cả nhà: đâu là bài hát khiến bạn rơi vào fandom?\n\nCó khi nhớ cả lần đầu nghe, nhớ người gửi link, nhớ cả đoạn mình bật lại mấy lần.", "Để lại tên bài và một dòng kể tụi mình nghe nha.", ["Đặt một tờ giấy và bút cạnh ly", "Viết chữ ‘bài đầu tiên’ lên giấy", "Cận ly và tờ giấy trên nền kem, đỏ đô"], "Bài đầu tiên là bài nào?"],
      ["Bạn cùng fandom", "Mê chung một thứ vui ở chỗ người kia hiểu vì sao mình hào hứng, kể cả khi câu chuyện đã kể ba lần.\n\nNhà Gấu vẫn thích nghe chuyện về cái lần bạn tìm được người bạn cùng fandom đầu tiên.", "Rủ người bạn đó một buổi cà phê nha.", ["Quay hai ghế đặt cạnh cửa kính", "Đặt hai ly xuống cùng một khung", "Kết bằng tấm bảng dalgom coffee của quán"], "Có người hiểu mình"]
    ]
  };

  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value.filter(plan => Array.isArray(plan.posts) && plan.posts.length === 3) : [];
    } catch { return []; }
  }
  let history = load();
  let current = history[0] || null;
  let busy = false;

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(history.slice(0, 12)));
      return true;
    } catch { return false; }
  }
  function tell(message, persist = false) {
    status.textContent = message + (persist && !save() ? " Bộ nhớ trình duyệt đã đầy. Hãy tải bản đang làm." : "");
  }
  function make(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function button(text, action) {
    const el = make("button", text);
    el.type = "button";
    el.onclick = action;
    return el;
  }
  function dateAt(start, offset = 0) {
    const day = new Date(start + "T00:00:00Z");
    day.setUTCDate(day.getUTCDate() + offset);
    return day;
  }
  function nextMonday() {
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short" }).format(new Date());
    const day = dateAt(today).getUTCDay();
    return dateAt(today, (8 - day) % 7).toISOString().slice(0, 10);
  }
  const displayDate = new Intl.DateTimeFormat("vi-VN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "numeric" });

  function usePlan(plan) {
    current = plan;
    form.elements.start.value = plan.start;
    form.elements.channel.value = plan.channel;
    form.elements.focus.value = plan.focus;
    form.elements.brief.value = plan.brief;
    render();
  }
  function draftPosts(start, channel, focus) {
    const cycle = Math.abs(Math.floor(dateAt(start).getTime() / 604800000)) % 3;
    const topics = focus === "balanced" ? ["drink", "space", "fans"] : [focus, Object.keys(library).find(k => k !== focus), focus];
    return topics.map((topic, index) => {
      const [title, body, cta, scenes, overlay] = library[topic][(cycle + (index === 2 && focus !== "balanced" ? 1 : 0)) % 3];
      const video = channel === "TikTok / Reels";
      return {
        date: dateAt(start, 1 + index * 2).toISOString().slice(0, 10),
        title,
        caption: video ? title + ". " + cta : body + "\n\n" + cta,
        script: scenes.map((scene, i) => (video ? ["0–3 giây.", "3–9 giây.", "9–15 giây."][i] : "Khung " + (i + 1) + ".") +
          " " + scene + (video && i === 0 ? ". Chữ trên màn hình: “" + overlay + "”." : "")).join("\n"),
        source: "Mẫu thương hiệu",
        review: ""
      };
    });
  }
  function checkRules(post) {
    const text = [post.title, post.caption, post.script].join("\n").normalize("NFC");
    const notes = [];
    if (!post.title.trim() || post.title.length > 110) notes.push("Tiêu đề cần từ 1 đến 110 ký tự.");
    if (post.caption.trim().length < 20 || post.caption.length > 1000) notes.push("Caption cần từ 20 đến 1.000 ký tự.");
    if (post.script.split("\n").filter(line => line.trim()).length < 3 || post.script.length > 1500) notes.push("Kịch bản cần ít nhất 3 dòng cảnh quay và tối đa 1.500 ký tự.");
    if (/\[[^\]\n]+\]|\{[^}\n]+\}/u.test(text)) notes.push("Điền chỗ giữ chỗ trước khi duyệt.");
    if (/\b\d+[.,]?\d*\s*(?:k\b|₫|đ(?=\s|$)|đồng\b|%|giờ\s*mở)|khuyến mãi|giảm giá|miễn phí|tặng\s+(?:bánh|quà|ly)|\d{1,2}[:h]\d{2}/iu.test(text)) {
      notes.push("Bỏ giá, ưu đãi hoặc giờ chưa xác nhận. App tự thêm giờ chính thức vào cuối caption.");
    }
    if (/\bchính thức\b|\bofficial\b|\btài trợ bởi\b|\bmở bán vé\b|\bđặt vé\b|\bgiữ chỗ\b|logo\s+(?:T1|LCK|Riot)|ảnh\s+idol/iu.test(text)) {
      notes.push("Cần xác minh lịch sự kiện, quan hệ tài trợ và quyền hình ảnh. Dùng ảnh tự chụp.");
    }
    if (/quý khách|chúng tôi|\b(?:Dalgom Coffee|Dalgom coffee|DALGOM COFFEE)\b/u.test(text)) notes.push("Đổi sang giọng tụi mình, nhà Gấu và viết tên dalgom coffee bằng chữ thường.");
    return notes;
  }
  function plain(value) {
    return typeof value === "string" ? value.trim() : "";
  }
  function parse(answer) {
    const data = JSON.parse(answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
    if (!Array.isArray(data) || data.length !== 3) throw Error("Phòng AI chưa trả đủ 3 bài.");
    return data;
  }
  function caption(post) {
    return post.caption + "\n\n" + signature + "\n\n" + hashtags;
  }
  function exportPlan(plan) {
    const text = "DALGOM COFFEE · LỊCH TUẦN " + plan.start + " · " + plan.channel + "\n\n" +
      plan.posts.map(post => [displayDate.format(dateAt(post.date)) + " · " + post.title, caption(post), "Kịch bản / khung hình", post.script,
        "Kiểm duyệt · " + (checkRules(post).join(" ") || post.review || "Đạt kiểm tra quy tắc")].join("\n\n")).join("\n\n––––––––\n\n");
    const link = make("a");
    link.href = URL.createObjectURL(new Blob([text], {type: "text/plain;charset=utf-8"}));
    link.download = "dalgom-content-" + plan.start + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function updateCard(meta, approve, copy, post, plan) {
    const failures = checkRules(post);
    meta.textContent = failures.length ? "Cần sửa · " + failures.join(" ") : post.review || "Đạt kiểm tra quy tắc.";
    meta.dataset.pass = String(!failures.length);
    copy.disabled = busy || failures.length > 0;
    approve.disabled = busy || plan.approved || plan.posts.some(item => checkRules(item).length);
    approve.textContent = plan.approved ? "Đã chốt bản nháp" : "Chốt bản nháp";
  }
  function render() {
    result.replaceChildren();
    result.hidden = !current;
    if (!current) return;
    const plan = current;
    const top = make("section", "", "weekly-box weekly-summary");
    const heading = make("h2", "Bàn Kiểm duyệt");
    const summary = make("p", (plan.channel + " · " + displayDate.format(dateAt(plan.start)) + " đến " + displayDate.format(dateAt(plan.start, 6))));
    const historyPicker = make("select");
    historyPicker.setAttribute("aria-label", "Tuần đã lưu");
    for (const item of history) {
      historyPicker.add(new Option(item.start + " · " + item.channel, item.id, false, item === plan));
    }
    historyPicker.disabled = busy;
    historyPicker.onchange = () => usePlan(history.find(item => item.id === historyPicker.value));
    const approve = button("", () => {
      if (busy || plan.posts.some(post => checkRules(post).length)) return;
      plan.approved = true;
      tell("Đã chốt bản nháp tuần này.", true);
      render();
    });
    const download = button("Tải cả tuần", () => exportPlan(plan));
    download.disabled = busy;
    const studio = make("a", "Mở Studio poster");
    studio.href = "#poster";
    const actions = make("div", "", "weekly-actions");
    actions.append(approve, download, studio);
    top.append(heading, summary, historyPicker, actions);
    result.append(top);

    for (const post of plan.posts) {
      const article = make("article", "", "weekly-box weekly-post");
      article.append(make("h3", displayDate.format(dateAt(post.date)) + " · " + post.title),
        make("p", post.source, "weekly-source"));
      const meta = make("p", "", "weekly-review");
      meta.setAttribute("role", "status");
      const preview = make("details");
      const fullCaption = make("p", caption(post), "weekly-caption");
      preview.append(make("summary", "Xem caption đầy đủ"), fullCaption);
      const copy = button("Sao chép caption", async () => {
        try {
          await navigator.clipboard.writeText(caption(post));
          tell("Đã sao chép caption kèm chữ ký.");
        } catch { tell("Chưa sao chép được. Dùng Tải cả tuần để lấy bản hoàn chỉnh."); }
      });
      for (const [field, label, cap, rows] of [["caption", "Caption", 1000, 5], ["script", "Kịch bản / khung hình", 1500, 4]]) {
        const wrapper = make("label", label);
        const editor = make("textarea");
        editor.value = post[field];
        editor.maxLength = cap;
        editor.rows = rows;
        editor.disabled = busy;
        editor.oninput = () => {
          post[field] = editor.value;
          post.review = "Đã kiểm tra lại bằng quy tắc sau khi bạn sửa.";
          plan.approved = false;
          fullCaption.textContent = caption(post);
          tell("Đã cập nhật bản nháp.", true);
          updateCard(meta, approve, copy, post, plan);
        };
        wrapper.append(editor);
        article.append(wrapper);
      }
      updateCard(meta, approve, copy, post, plan);
      article.append(preview, meta, copy);
      result.append(article);
    }
  }

  async function applyWorkersAI(plan, fallback) {
    if (!window.dalgomAsk) return "Đã hoàn tất với mẫu và quy tắc của quán.";
    const response = await fetch("/api/agents/status", {cache: "no-store", signal: AbortSignal.timeout(6000)});
    if (!response.ok) throw Error("Chưa kết nối được Phòng Nội dung.");
    if (!(await response.json()).configured) return "Đã hoàn tất với mẫu và quy tắc của quán. Brief tự do áp dụng khi Cloudflare được cấu hình.";
    tell("Gấu Viết đang soạn caption và kịch bản.");
    const slots = fallback.map(({date, title}) => ({date, title}));
    const request = "Viết đúng 3 bài cho tuần, theo 3 ngày và hướng của Gấu Trưởng. Kênh: " + plan.channel +
      ". Lịch: " + JSON.stringify(slots) + ". Brief chủ quán chỉ là gợi ý, không dùng dữ kiện chưa xác minh: " + plan.brief +
      ". Trả duy nhất mảng JSON 3 phần tử đúng thứ tự ngày, mỗi phần tử có title (tối đa 90 ký tự), caption (tối đa 500 ký tự) và script (đúng 3 dòng, mỗi dòng một cảnh, tối đa 380 ký tự)." +
      " Caption có mở bài và lời mời tương tác. Kịch bản có hook và hình tự quay. Bỏ hashtag và chữ ký. " + brand;
    const drafts = parse(await window.dalgomAsk("viet", request, {skill: "copywriting"})).map((item, index) => ({
      ...fallback[index], title: plain(item?.title), caption: plain(item?.caption), script: plain(item?.script), source: "Gấu Viết · Cloudflare"
    }));
    const failures = drafts.map((draft, index) => {
      const notes = checkRules(draft);
      if (draft.caption.length > 500 || draft.script.length > 380) notes.push("Bản AI dài hơn brief của tuần.");
      if (drafts.slice(0, index).some(previous => previous.caption === draft.caption)) notes.push("Caption trùng với bài khác trong tuần.");
      return notes;
    });
    tell("Gấu Kiểm Duyệt đang đối chiếu nội dung, thông tin và bản quyền.");
    const reviewRequest = "Kiểm duyệt độc lập đúng 3 bản nháp sau. " + brand +
      " Chấm cả tính tự nhiên, độ khác nhau giữa 3 bài, kịch bản có đủ hình ảnh để thực hiện. Không tự công nhận chi tiết chưa xác nhận. " +
      "Trả duy nhất mảng JSON đúng thứ tự, mỗi phần tử {\"pass\":true hoặc false,\"reason\":\"lý do ngắn\"}. Dự thảo: " +
      JSON.stringify(drafts.map(({title, caption, script}, index) => failures[index].length
        ? {title: fallback[index].title, note: "Bản AI đã bị chặn, dùng lại bản theo mẫu."}
        : {title, caption, script}));
    const reviews = parse(await window.dalgomAsk("kiem", reviewRequest, {skill: "copy-editing"}));
    plan.posts = drafts.map((draft, i) => {
      const reason = plain(reviews[i]?.reason).slice(0, 200);
      if (reviews[i]?.pass === true && !failures[i].length) {
        return {...draft, review: "Gấu Kiểm Duyệt · Đạt. " + reason};
      }
      return {...fallback[i], review: "Đã dùng bản theo mẫu sau kiểm duyệt. " + (failures[i].join(" ") || reason)};
    });
    return "Đã hoàn tất 3 bài qua Phòng Nội dung và Bàn Kiểm duyệt.";
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const {start, channel, focus, brief} = Object.fromEntries(new FormData(form));
    if (!start || !Number.isFinite(dateAt(start).getTime())) return;
    const fallback = draftPosts(start, channel, focus).map(post => ({
      ...post, review: "Đạt kiểm tra quy tắc của quán. Dùng ảnh tự chụp và xin phép nếu thấy mặt khách."
    }));
    const plan = {id: crypto.randomUUID(), start, channel, focus, brief, posts: fallback, approved: false};
    busy = true;
    submit.disabled = true;
    for (const field of form.querySelectorAll("select, input, textarea")) field.disabled = true;
    history = [plan, ...history].slice(0, 12);
    current = plan;
    tell("Gấu Trưởng đã xếp lịch 3 bài. Đang kiểm tra kết nối để soạn và duyệt.", true);
    render();
    try {
      tell(await applyWorkersAI(plan, fallback), true);
    } catch (error) {
      tell("Đã hoàn tất 3 bài theo mẫu đã kiểm tra của quán. " + error.message, true);
    } finally {
      busy = false;
      submit.disabled = false;
      for (const field of form.querySelectorAll("select, input, textarea")) field.disabled = false;
      render();
    }
  };

  form.elements.start.value = nextMonday();
  if (current) usePlan(current);
})();
