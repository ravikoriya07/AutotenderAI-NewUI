const fields = [
  ...document.querySelectorAll(
    "#v-details [id],#enq-return,#enq-link,#enq-works",
  ),
].filter((e) => e.matches("input,textarea"));
// Messages show as the app's toasts instead of browser alert popups.
window.alert = (message) => {
  const text = String(message ?? "");
  const kind = /^(Select at least|No |This company is already)/.test(text)
    ? "error"
    : /confirmed|^Saved$/.test(text)
      ? "success"
      : "info";
  parent.postMessage({ type: "enquiry-toast", kind, text }, "*");
};
let initialized = false;
let receivedDialog = null;
let liveProject = null;
const addedContacts = [];
function restoreContact(entry) {
  const list = entry.catalog
    ? (CONTACTS_DB[entry.catalog] ??= [])
    : SAMPLE_CONTACTS;
  if (!list.some((c) => c.company === entry.contact.company))
    list.push(entry.contact);
}
function saveDirectoryContact() {
  const inputs = [...el("dp-body").querySelectorAll("input")];
  const [company, name, tel, email, area] = inputs.map((input) =>
    input.value.trim(),
  );
  inputs[0].required = true;
  inputs[3].type = "email";
  if (!inputs.every((input) => input.reportValidity())) return;
  const catalog = contactsActiveTrade.startsWith("__db__")
    ? contactsActiveTrade.slice(6)
    : TRADE_DB_MAP[contactsActiveTrade];
  const entry = {
    catalog,
    contact: { company, name, tel, email, area, trades: [contactsActiveTrade] },
  };
  const list = catalog ? CONTACTS_DB[catalog] : SAMPLE_CONTACTS;
  if (list?.some((c) => c.company === company)) {
    alert("This company is already in this trade.");
    return;
  }
  addedContacts.push(entry);
  restoreContact(entry);
  closeContactDetail();
  el("contact-search").value = "";
  el("area-filter").value = "all";
  el("sel-only").checked = false;
  renderContactTable();
  renderCdbSidebar();
  persist();
}
const pendingAI = new Map();
function installCompactNavigation() {
  const picker = document.createElement("select");
  picker.className = "enquiry-view-picker";
  picker.setAttribute("aria-label", "Enquiry section");
  const buttons = [...document.querySelectorAll("#nav .ntab")];
  for (const button of buttons) {
    const target = button
      .getAttribute("onclick")
      .match(/showView\('([^']+)'\)/)[1];
    picker.add(new Option(button.textContent.trim(), target));
  }
  const open = showView;
  showView = (id) => {
    open(id);
    picker.value = id;
    buttons.forEach((button) =>
      button.setAttribute(
        "aria-current",
        button.classList.contains("active") ? "page" : "false",
      ),
    );
  };
  picker.onchange = () => showView(picker.value);
  el("hdr").append(picker);
}
function requestEnquiryAI(url, options) {
  const key = crypto.randomUUID(),
    body = JSON.parse(options.body);
  return new Promise((resolve, reject) => {
    pendingAI.set(key, { resolve, reject });
    parent.postMessage(
      {
        type: "enquiry-ai",
        key,
        action: body.tools ? "contact" : "quote",
        prompt: body.messages[0].content,
      },
      "*",
    );
  });
}
function persist() {
  if (!initialized) return;
  const values = Object.fromEntries(
    fields.map((f) => [f.id, f.type === "checkbox" ? f.checked : f.value]),
  );
  parent.postMessage(
    {
      type: "enquiry-save",
      state: {
        values,
        addedContacts,
        tradeDates: Object.fromEntries(
          [...el("trade-date-rows").children].map((row, i) => [
            TRADES[i]?.id,
            [...row.querySelectorAll("input")].map((f) => f.value),
          ]),
        ),
        contacts: Object.fromEntries(
          Object.entries(contactsSelected).map(([k, v]) => [k, [...v]]),
        ),
        sent: enqSent,
        log: enqSentLog,
        chasing: chaseData,
        docs: [...docsSelStd],
        tradeDocs: [...docsSelTrade],
        docsActiveTrade,
      },
    },
    "*",
  );
}
window.addEventListener("message", (event) => {
  if (event.source !== parent) return;
  const message = event.data;
  if (message?.type === "file-error") {
    if (receivedDialog) {
      receivedDialog.querySelector("output").textContent = message.text;
      receivedDialog.querySelector("[type=submit]").disabled = false;
    }
    return;
  }
  if (message?.type === "file-stored") {
    const q = message.record,
      t = TRADES.find((t) => t.label === q.trade);
    if (t) {
      (QUOTES_DATA[t.id] ??= []).push({
        company: q.recipient,
        file: q.quoteFile.name,
        attachment: q.quoteFile,
        date: q.quoteDate,
        value: q.quoteValue,
        contact: "",
        email: "",
      });
    }
    chaseData.push({
      id: Math.max(0, ...chaseData.map((r) => r.id)) + 1,
      workId: q.id,
      trade: q.trade,
      company: q.recipient,
      name: "",
      email: "",
      sentDate: "",
      returnDate: "",
      status: "quote-received",
      chase1: "",
      chase2: "",
      notes: q.quote,
    });
    receivedDialog?.close();
    renderQuotes();
    persist();
    return;
  }
  if (message?.type === "theme") {
    document.documentElement.dataset.dark = String(message.dark);
    return;
  }
  if (message?.type === "ai-result") {
    const task = pendingAI.get(message.key);
    if (!task) return;
    pendingAI.delete(message.key);
    if (message.error) task.reject(Error(message.error));
    else
      task.resolve({
        json: async () => ({
          content: [{ type: "text", text: JSON.stringify(message.result) }],
        }),
      });
    return;
  }
  if (message?.type !== "enquiry-init" || initialized) return;
  const { project, example, state } = message;
  el("enquiry-back").onclick = () =>
    parent.postMessage({ type: "enquiry-back" }, "*");
  const links = example
    ? [["Return to project", "Project workspace"]]
    : [
        ["Project register", "Project register"],
        ["Reference example", "Reference example"],
      ];
  for (const [label, view] of links) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () =>
      parent.postMessage({ type: "enquiry-view", view }, "*");
    el("enquiry-related").append(button);
  }
  if (!example) {
    liveProject = project;
    for (const f of fields) if (f.type !== "checkbox") f.value = "";
    for (const [key, value] of Object.entries(project.fields))
      if (el(key)) el(key).value = value;
    STD_DOCS = project.files;
    TRADE_DOCS = {};
    const preferred = project.trades.map((label, i) => {
      const known = TRADES.find(
        (t) => t.label.toLowerCase() === label.toLowerCase(),
      );
      return known || { id: "pkg-" + i, label, ds: "not-started" };
    });
    if (project.scheduleTrades.length && preferred.length) TRADES = preferred;
    else TRADES = TRADES.concat(preferred.filter((t) => !TRADES.includes(t)));
    for (const t of TRADES) {
      const words = t.label
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3);
      TRADE_DOCS[t.id] = project.files
        .filter((name) => words.some((w) => name.toLowerCase().includes(w)))
        .map((name) => ({ name, type: "Project document" }));
    }
    const first = TRADES[0].id;
    docsActiveTrade =
      enqActiveTrade =
      aiActiveTrade =
      quotesActiveTrade =
        first;
    docsSelStd = new Set();
    docsSelTrade = new Set();
    chaseData = [];
    QUOTES_DATA = {};
    STATS_DATA = [];
    SAMPLE_CONTACTS = project.enquiries
      .filter((q) => q.recipient)
      .map((q, i) => ({
        id: i,
        company: q.recipient,
        name: "",
        email: q.recipient.includes("@") ? q.recipient : "",
        tel: "",
        area: "",
        trades: TRADES.filter((t) => t.label === q.trade).map((t) => t.id),
      }));
    for (const q of project.enquiries) {
      const t = TRADES.find((t) => t.label === q.trade);
      if (!t) continue;
      if (q.status !== "Draft")
        chaseData.push({
          id: chaseData.length + 1,
          workId: q.id,
          trade: q.trade,
          company: q.recipient,
          name: "",
          email: q.recipient.includes("@") ? q.recipient : "",
          sentDate: "",
          status: q.status === "Received" ? "quote-received" : "sent",
          returnDate: "",
          chase1: "",
          chase2: "",
          notes: q.quote || "",
        });
      const amount =
        q.quote?.match(/£\s*([\d,]+(?:\.\d+)?)/) ||
        q.quote?.trim().match(/^(\d+(?:\.\d+)?)$/);
      if (amount || Number.isFinite(q.quoteValue))
        (QUOTES_DATA[t.id] ??= []).push({
          company: q.recipient,
          file: q.quoteFile?.name || q.quote,
          attachment: q.quoteFile,
          date: q.quoteDate || "",
          value: q.quoteValue ?? Number(amount[1].replaceAll(",", "")),
          contact: "",
          email: "",
        });
    }
    const originalDocs = renderDocs;
    renderDocs = () => {
      originalDocs();
      const trade = TRADES.find((t) => t.id === docsActiveTrade);
      if (!trade || !project.scheduleTrades.includes(trade.label)) return;
      const button = document.createElement("button");
      button.className = "btn btn-secondary btn-sm";
      button.textContent = "Download trade schedule";
      button.onclick = () =>
        parent.postMessage(
          { type: "enquiry-trade-sheet", trade: trade.label },
          "*",
        );
      el("docs-main").querySelector(".flex-g")?.prepend(button);
    };
    const previousConfirm = confirmForEnquiry;
    confirmForEnquiry = () => {
      const confirmed = [];
      for (const [key, companies] of Object.entries(contactsSelected)) {
        if (!companies.size) continue;
        const catalog = key.startsWith("__db__")
          ? key.slice(6)
          : TRADE_DB_MAP[key];
        let trade = TRADES.find(
          (t) => t.id === key || (catalog && TRADE_DB_MAP[t.id] === catalog),
        );
        if (!trade) {
          trade = {
            id: "directory-" + TRADES.length,
            label: catalog || key,
            ds: "ready",
          };
          TRADES.push(trade);
          TRADE_DB_MAP[trade.id] = catalog;
        }
        const contacts = CONTACTS_DB[catalog] || SAMPLE_CONTACTS;
        for (const company of companies) {
          const c = contacts.find((c) => c.company === company);
          confirmed.push({
            trade: trade.label,
            recipient: c?.email || company,
          });
        }
        contactsSelected[trade.id] = new Set(companies);
      }
      if (confirmed.length)
        parent.postMessage(
          { type: "enquiry-confirm", contacts: confirmed },
          "*",
        );
      previousConfirm();
    };
    const originalContacts = getTradeContacts;
    getTradeContacts = (id) => {
      const set = contactsSelected[id];
      const draft = SAMPLE_CONTACTS.filter((c) => c.trades.includes(id));
      const available = CONTACTS_DB[TRADE_DB_MAP[id]] || [];
      if (set?.size)
        return [...available, ...draft].filter(
          (c, i, list) =>
            set.has(c.company) &&
            list.findIndex((x) => x.company === c.company) === i,
        );
      return [...draft, ...originalContacts(id)].filter(
        (c, i, list) => list.findIndex((x) => x.company === c.company) === i,
      );
    };
    renderInbox = () => {
      el("qt-inbox-c").innerHTML =
        '<div class="card"><div class="card-hd"><div class="card-title">Outlook Inbox Monitor</div></div><div class="card-pad">No inbox connected to this project.</div></div>';
    };
  }
  if (state) {
    for (const entry of state.addedContacts || []) {
      addedContacts.push(entry);
      restoreContact(entry);
    }
    for (const f of fields)
      if (state.values?.[f.id] !== undefined) {
        if (f.type === "checkbox") f.checked = state.values[f.id];
        else f.value = state.values[f.id];
      }
    contactsSelected = Object.fromEntries(
      Object.entries(state.contacts || {}).map(([k, v]) => [k, new Set(v)]),
    );
    enqSent = state.sent || {};
    enqSentLog = state.log || [];
    if (state.chasing) {
      if (example) chaseData = state.chasing;
      else {
        const saved = new Map(state.chasing.map((r) => [r.workId, r]));
        chaseData = chaseData.map((r) => ({
          ...r,
          ...saved.get(r.workId),
          id: r.id,
        }));
      }
    }
    if (TRADES.some((t) => t.id === state.docsActiveTrade))
      docsActiveTrade = state.docsActiveTrade;
    docsSelStd = new Set(state.docs || []);
    docsSelTrade = new Set(state.tradeDocs || []);
  }
  buildTradeDateRows();
  [...el("trade-date-rows").children].forEach((row, i) => {
    const saved = state?.tradeDates?.[TRADES[i]?.id];
    if (saved)
      row.querySelectorAll("input").forEach((input, j) => {
        input.value = saved[j] ?? input.value;
      });
  });
  installCompactNavigation();
  showView("v-details");
  initialized = true;
  document.body.style.visibility = "";
  const font = document.getElementById("enquiry-font");
  if (font) document.head.append(font.content.cloneNode(true));
});
for (const name of ["input", "change", "click"])
  document.addEventListener(name, persist);

document.addEventListener("click", (event) => {
  if (!liveProject) return;
  const upload = event.target.closest("#upload-quotation");
  const open = event.target.closest("[data-quote-index]");
  if (open) {
    const quote = (QUOTES_DATA[quotesActiveTrade] || [])
      .slice()
      .sort((a, b) => a.value - b.value)[Number(open.dataset.quoteIndex)];
    if (quote?.attachment)
      parent.postMessage(
        { type: "enquiry-open-file", file: quote.attachment },
        "*",
      );
    else alert("No source file is attached to this quotation.");
  }
  if (!upload) return;
  const trade = TRADES.find((t) => t.id === quotesActiveTrade);
  if (!trade) return;
  const dialog = document.createElement("dialog");
  receivedDialog = dialog;
  dialog.className = "quote-dialog";
  dialog.innerHTML =
    '<form><h3>Store quotation</h3><label>Contractor<input name="contractor" required></label><label>Quotation amount (£)<input type="number" step="0.01" min="0" name="amount" required></label><label>Quotation file<input type="file" name="file" required></label><output></output><div><button type="button" class="btn btn-secondary">Cancel</button> <button type="submit" class="btn btn-primary">Save quotation</button></div></form>';
  dialog.querySelector("[type=button]").onclick = () => dialog.close();
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!String(f.get("contractor")).trim()) return;
    dialog.querySelector("[type=submit]").disabled = true;
    parent.postMessage(
      {
        type: "enquiry-file",
        company: String(f.get("contractor")).trim(),
        value: Number(f.get("amount")),
        file: f.get("file"),
        trade: trade.label,
      },
      "*",
    );
  };
  dialog.onclose = () => {
    dialog.remove();
    receivedDialog = null;
  };
  document.body.appendChild(dialog);
  dialog.showModal();
});
const drawStatistics = renderStats;
renderStats = () => {
  if (liveProject) {
    const companies = new Map();
    for (const row of chaseData) {
      const id = TRADES.find((t) => t.label === row.trade)?.id;
      const quotes = QUOTES_DATA[id] || [];
      const contractor = companies.get(row.company) || {
        id: companies.size + 1,
        company: row.company,
        trades: [],
        region: "",
        status: "new",
        history: [],
      };
      if (!contractor.trades.includes(row.trade))
        contractor.trades.push(row.trade);
      contractor.history.push({
        proj: el("p-name").value,
        trade: row.trade,
        status: row.status,
        response: "",
        quoted: quotes.find((q) => q.company === row.company)?.value ?? null,
        lowest: quotes.length ? Math.min(...quotes.map((q) => q.value)) : null,
      });
      companies.set(row.company, contractor);
    }
    STATS_DATA = [...companies.values()];
  }
  drawStatistics();
};
