(() => {
  const form = document.getElementById("weekly-form");
  const result = document.getElementById("weekly-result");
  const status = document.getElementById("weekly-status");
  const submit = form.querySelector('[type="submit"]');
  const key = "dalgom-weekly-content-v1";
  const signature = "🐻 dalgom coffee | 달콤한 하루\n📍 61 Nguyễn Hy Quang, Đống Đa, Hà Nội\n⏰ 7:00 – 23:00 mỗi ngày";
  const hashtags = "#dalgomcoffee #달곰 #달콤한하루";
  const brand = "Viết tự nhiên như một bạn đứng quầy, xưng tụi mình, gọi bạn. Tên dalgom coffee luôn viết thường. " +
    "Dùng món trên menu, chỉ đưa ra thông tin đã xác nhận. Không tự thêm ưu đãi, giá hay sự kiện. " +
    "Quay dọc tại quán, ưu tiên ánh sáng cửa kính, tiếng thật và đôi tay nhân viên. Không quay rõ khách khi chưa xin phép.";
  // An offline shot list is explicitly labelled. Never substitute it for a rejected AI draft.
  const shots = {
    drink: [
      ["Orange Americano","Cam trước hay cà phê trước?","Bổ đôi quả cam sát ống kính. Giữ tiếng dao chạm thớt","Từ trên cao quay tay vắt cam, cắt đúng lúc nước chạm đá","Hạ máy ngang thân ly, lấy nét vào dòng espresso chạm lớp cam","Bạn thích ngắm hai lớp hay khuấy luôn?"],
      ["Matcha Latte","Đố bạn nghe ra tiếng gì trước khi thấy ly.","Đặc tả bọt xanh, giấu chiếc chổi ngoài khung","Lùi máy để thấy cổ tay đánh matcha. Thu riêng tiếng chổi","Quay nghiêng 45 độ khi matcha chảy qua viên đá trên sữa","Bạn uống matcha vào buổi sáng hay đầu giờ chiều?"],
      ["Coco Americano","Trong veo thế này mà lại là cà phê?","Đặt ly nước dừa và đá cạnh cửa kính, quay xuyên qua ly","Chuyển nét sang espresso vừa chiết. Giữ tiếng máy","Khóa máy ngang ly, quay liên tục lúc rót cà phê lên nước dừa","Bạn từng thử cà phê với nước dừa chưa?"],
      ["Bạc sỉu","Chỉ cần nghe tiếng thìa chạm đá là mình tỉnh rồi.","Cận chiếc thìa chạm thành ly, giữ âm thanh gốc","Quay từ trên xuống khi cà phê chạm sữa","Quay ngang cảnh khuấy, giữ đến khi màu sữa đổi đều","Bạn thích bạc sỉu nghiêng về sữa hay cà phê?"],
      ["Trà quýt","Bóc một múi quýt là cả quầy biết mình đang pha gì.","Cận tay bóc vỏ quýt trong ánh sáng xiên","Bắt nét vào dòng trà đi qua đá, thu tiếng rót","Lùi máy để thấy ly trà cạnh vỏ quýt trên quầy","Trà quýt sẽ đi cùng chiếc bánh nào của bạn?"],
      ["Caramel Macchiato","Có một đoạn mình hay tua lại lúc pha caramel macchiato.","Quay sát dòng espresso đổ vào ly rồi cắt ngay","Lùi về cảnh chuẩn bị sữa, để tiếng đá dẫn nhịp","Quay chậm trọn cảnh cà phê chạm sữa từ phía có nắng","Bạn có chờ ngắm một chút rồi mới khuấy không?"]
    ],
    cake: [
      ["Original Croffle","Nhớ bật tiếng khi xem chiếc bánh này nha.","Bẻ một góc bánh sát micro, không nhạc nền","Cận mặt bánh khi mở máy ép, giữ màu vàng thật","Đưa hai nửa bánh lại gần máy, lấy nét vào thớ bên trong","Bạn ăn phần rìa hay phần giữa trước?"],
      ["Banana Croffle","Vừa xếp xong miếng chuối cuối là mình đã muốn ăn rồi.","Đặt lát chuối cuối cùng, quay thẳng từ trên xuống","Cắt lùi về cảnh thái chuối, khớp ba nhịp dao","Góc thấp theo chiếc đĩa trượt từ quầy ra bàn","Hẹn ai chia đôi chiếc bánh này nhỉ?"],
      ["Coconut Croffle","Hai thứ cần ăn ngay khi vừa gặp nhau.","Đặc tả kem dừa chạm mặt bánh","Quay ngang sát đĩa để thấy cả kem lẫn vân bánh","Bẻ một miếng bánh, lấy một chút kem bằng cạnh bánh","Bạn ăn kem trước hay để kem tan vào bánh?"],
      ["Salted Cheese Croffle","Có người chỉ chờ đúng phần rìa giòn này.","Đưa phần rìa bánh vào vùng sáng bên cửa kính","Từ góc 45 độ, quay khi phủ kem phô mai mặn","Bắt nét vào vết cắt qua lớp kem và bánh. Giữ tiếng giòn","Món mặn ngọt này bạn chọn ăn cùng trà hay cà phê?"]
    ],
    space: [
      ["Một góc bên cửa kính","Chiếc bàn này mỗi giờ lại có một màu khác.","Khóa máy vào bóng cửa sổ trên bàn trống","Quay lại cùng khung hình sau một giờ, đặt ly vào đúng vệt nắng","Ghép hai khung bằng cú che ống kính với lòng bàn tay","Bạn thích ngồi đây vào giờ nào?"],
      ["Đoán món qua âm thanh","Ba tiếng động này đi cùng một món trên quầy.","Cận tay gạt đá vào ly, thu âm riêng","Quay máy pha cận cảnh, chỉ giữ tiếng chiết cà phê","Đặt ly Iced Americano lên quầy, kéo nét sang tên quán","Bạn đoán đúng từ giây thứ mấy?"],
      ["Hẹn nhau ở quầy","Tin nhắn ngắn nhất để rủ nhau đi cà phê là gì?","Đặt hai chiếc ghế cùng chiều, chỉ quay từ lưng ghế xuống","Giữ cùng cao độ máy, cắt theo nhịp hai ly được đặt xuống","Hai bàn tay chạm ly, lấy nét vào cửa kính phía sau","Gửi người hay nhắn bạn đúng hai chữ “đi không?”"],
      ["Từ phía trong quầy","Đây là góc tụi mình thấy mỗi khi đưa bạn một ly nước.","Đặt máy sau vai người pha, chỉ lấy tay và mặt quầy","Theo chuyển động lau khô thành ly, để logo hướng ra ngoài","Đặt máy ở vị trí người nhận, nối cảnh bằng chuyển động đẩy ly","Lần tới bạn muốn nhìn quán từ góc nào?"],
      ["Chiếc bàn đầu ngày","Quán trước khi đón người khách đầu tiên trông thế nào?","Quay ngang mặt bàn, kéo ghế vào đúng vị trí","Cắt sang tay lau quầy rồi lấy nét vào ánh sáng ngoài cửa","Quay rộng từ quầy nhìn ra lúc chưa có khách, giữ tiếng phố","Hôm nay bạn muốn ngồi cạnh cửa hay gần quầy?"]
    ]
  };
  function weekStart() {
    const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",dateStyle:"short"}).format(new Date());
    return dateAt(today,-((dateAt(today).getUTCDay()+6)%7)).toISOString().slice(0,10);
  }
  function shootPlan(start,focus){
    const week=Math.floor(dateAt(start).getTime()/604800000);
    const topics=focus in shots?[focus,focus,focus]:["drink","cake","space"];
    return topics.map((topic,i)=>{
      const bank=shots[topic];
      const [title,hook,a,b,c,end]=bank[((week+i)%bank.length+bank.length)%bank.length];
      const script=["0–3s · "+a+". Chữ trên hình “"+hook+"”","3–8s · "+b+".","8–15s · "+c+".",
        "15–20s · Giữ khung cuối 2 giây, đọc “"+end+"” rồi cắt về cảnh đầu."].join("\n");
      return {title,caption:hook+"\n\n"+end,script,date:dateAt(start,1+i*2).toISOString().slice(0,10),
        source:"Lịch quay có sẵn · không dùng AI",review:"Chưa duyệt. Kiểm tra món và chuẩn bị đạo cụ trước khi quay."};
    });
  }
  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value.filter(plan => Array.isArray(plan.posts) && plan.posts.length === 3) : [];
    } catch { return []; }
  }
  let history = load();
  for(const plan of history)for(const post of plan.posts){
    for(const key of ['title','caption','script','review']){
      if(typeof post[key]==='string')post[key]=window.dalgomBrand(post[key]);
    }
  }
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
  const displayDate = new Intl.DateTimeFormat("vi-VN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "numeric" });

  function usePlan(plan) {
    current = plan;
    form.elements.start.value = plan.start;
    form.elements.channel.value = plan.channel;
    form.elements.focus.value = plan.focus==="fans"?"balanced":plan.focus;
    form.elements.brief.value = plan.brief;
    render();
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
    if (/quý khách|chúng tôi/u.test(text)) notes.push("Đổi sang giọng tụi mình, nhà Gấu và viết tên dalgom coffee bằng chữ thường.");
    return notes;
  }
  function plain(value) {
    return typeof value === "string" ? window.dalgomBrand(value.trim()) : "";
  }
  function parse(answer) {
    let data;
    try {data = JSON.parse(answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));} catch {throw Error("AI trả sai định dạng. Hãy thử lại với yêu cầu ngắn hơn.")}
    if (!Array.isArray(data) || data.length !== 3) throw Error("Phòng AI chưa trả đủ 3 bài.");
    return data;
  }
  function caption(post) {
    return post.caption + "\n\n" + signature + "\n\n" + hashtags;
  }
  function exportPlan(plan) {
    const text = "dalgom coffee · LỊCH TUẦN " + plan.start + " · " + plan.channel + "\n\n" +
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
      historyPicker.add(new Option(item.start + " · " + item.channel + (item.auto?" · Lịch quay":" · "+item.posts[0].title.slice(0,25)), item.id, false, item === plan));
    }
    historyPicker.disabled = busy;
    historyPicker.onchange = () => usePlan(history.find(item => item.id === historyPicker.value));
    const approve = button("", () => {
      if (busy || plan.posts.some(post => checkRules(post).length)) return;
      if(plan.posts.some(p=>!p.review?.startsWith("Đạt"))&&!confirm("Có bài cần sửa hoặc chưa được AI duyệt. Bạn đã tự kiểm tra và muốn chốt bản này?"))return;
      plan.approved = true;
      tell("Đã chốt bản nháp tuần này.", true);
      render();
    });
    const download = button("Tải cả tuần", () => exportPlan(plan));
    download.disabled = busy;
    const studio = make("a", "Mở Studio poster");
    studio.href = "#poster";
    const actions = make("div", "", "weekly-actions");
    const weekButton=button("Lịch quay tuần này",()=>{usePlan(history.find(x=>x.start===weekStart()&&x.auto)||history[0]);tell("")});
    weekButton.disabled=busy;
    actions.append(weekButton);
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
        editor.onblur = () => { editor.value=post[field] };
        editor.oninput = () => {
          post[field] = window.dalgomBrand(editor.value);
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

  function addPlan(plan){
    history=[plan,...history.filter(x=>x.id!==plan.id)];
    const pinned=history.find(x=>x.start===weekStart()&&x.auto);
    if(history.length>12)history=[...history.slice(0,11),pinned&&!history.slice(0,11).includes(pinned)?pinned:history[11]];
    current=plan;
    if(!save())tell("Chưa lưu được. Hãy tải bản đang làm.");
  }
  function prepareWeek(){
    const start=weekStart();
    if(busy||history.some(x=>x.start===start&&x.auto))return;
    const previous=current;
    const plan={id:"local-"+start,auto:true,start,focus:"balanced",brief:"",channel:"TikTok / Reels",posts:shootPlan(start,"balanced"),approved:false};
    addPlan(plan);
    if(previous && (form.elements.brief.value.trim()||document.activeElement?.matches("textarea,input,select"))){
      current=previous;render();tell("Đã có lịch mới. Chọn Lịch quay tuần này để xem.");
    }else usePlan(plan);
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy)return;
    const {start,channel,focus,brief}=Object.fromEntries(new FormData(form));
    if(!start||!Number.isFinite(dateAt(start).getTime()))return;
    const slots=shootPlan(start,focus);
    const plan={id:crypto.randomUUID(),start,channel,focus,brief,approved:false};
    const fields=form.querySelectorAll("select,input,textarea,button");
    busy=true;for(const field of fields)field.disabled=true;
    render();
    try{
      tell("Gấu Viết đang soạn 3 bài. Bản đang xem vẫn được giữ.");
      const question="Viết đúng 3 bài cho "+channel+". Ưu tiên tuyệt đối brief của quán nếu có: "+brief+
        ". Hướng mặc định nếu chưa có brief: "+slots.map(x=>x.title).join(", ")+". Ngày đăng theo thứ tự: "+slots.map(x=>x.date).join(", ")+
        ". "+brand+" Chỉ trả mảng JSON 3 phần tử, mỗi phần tử gồm title (tối đa 100 ký tự), caption (60 đến 450 ký tự) và script (chuỗi 4 đến 6 dòng tách bằng ký tự xuống dòng trong JSON, tối đa 850 ký tự). Kịch bản phải có mốc giây, hook, góc máy, thao tác/quay cận, âm thanh, chữ trên màn hình, CTA. Mỗi bài một ý khác nhau. Không thêm chữ ký, hashtag.";
      const response=parse(await window.dalgomAsk("viet",question,{skill:"copywriting"}));
      plan.posts=response.map((x,i)=>({
        title:plain(x?.title),caption:plain(x?.caption),script:Array.isArray(x?.script)?x.script.map(plain).join("\n"):plain(x?.script).replace(/\\n/g,"\n"),
        date:slots[i].date,source:"Bản nháp AI · Gấu Viết",review:"Chưa kiểm duyệt"
      }));
      if(plan.posts.some(x=>!x.title||!x.caption||!x.script))throw Error("Có bài thiếu tiêu đề, caption hoặc kịch bản.");
      const failures=plan.posts.map((x,i)=>{
        const notes=checkRules(x);
        if(plan.posts.slice(0,i).some(prev=>prev.caption===x.caption))notes.push("Trùng nội dung trong tuần.");
        if(!/\d\s*(s\b|giây)/i.test(x.script))notes.push("Kịch bản cần mốc giây.");
        return notes;
      });
      addPlan(plan); render();
      tell("Đã có 3 bản nháp. Gấu Kiểm Duyệt đang đọc từng bài.");
      const request="Kiểm duyệt độc lập ba bài. "+brand+" Brief: "+brief+
        ". Đánh giá độ tự nhiên, khả năng quay thực tế, sự khác biệt giữa các bài. Trả mảng JSON 3 phần tử theo thứ tự, mỗi phần tử có pass (boolean) và reason (ngắn gọn, cụ thể). "+
        JSON.stringify(plan.posts.map(x=>({title:x.title.slice(0,100),caption:x.caption.slice(0,450),script:x.script.slice(0,850)})));
      const reviews=parse(await window.dalgomAsk("kiem",request,{skill:"copy-editing"}));
      let passed=0;
      for(const [i,draft] of plan.posts.entries()){
        const ok=reviews[i]?.pass===true&&!failures[i].length;
        if(ok)passed++;
        draft.review=(ok?"Đạt · ":"Cần sửa · ")+[...failures[i],plain(reviews[i]?.reason)].filter(Boolean).join(" ");
      }
      tell(passed+"/3 bài đạt kiểm duyệt. "+(passed<3?"Giữ nguyên bản nháp chưa đạt để bạn sửa.":"Bạn có thể xem và chốt bản nháp."),true);
    }catch(error){
      tell((current===plan?"Chưa duyệt được. Giữ lại 3 bản nháp AI. ":"Chưa tạo được lịch AI. Bản đang xem không thay đổi. ")+error.message,true);
    }finally{
      busy=false;for(const field of fields)field.disabled=false;render();
    }
  };
  prepareWeek();
  if(current)usePlan(current);
  window.addEventListener("focus",prepareWeek);
  window.addEventListener("hashchange",prepareWeek);
  setInterval(prepareWeek,60000);
})();
