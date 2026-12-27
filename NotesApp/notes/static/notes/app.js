const COMMON = new Set("about after also and are because been before but can could does for from had has have how into its more must not note notes only our say says should than that the their them then there these they this those use uses was were what when where which who why will with would you your في من على الى إلى عن هذا هذه التي الذي ملاحظة".split(" "));
const models = new Map();

function build(stage, text = stage.dataset.text) {
  try {
    models.set(stage, new Model(stage, text));
  } catch {
    document.body.classList.add("is-flat");
  }
  return models.get(stage);
}

function plain(word) {
  return letters(word).join("").toLowerCase();
}

function markTitle(title, query) {
  const text = title.textContent;
  const at = text.toLowerCase().indexOf(query);
  if (at < 0) return;
  const mark = document.createElement("mark");
  mark.textContent = text.slice(at, at + query.length);
  title.replaceChildren(text.slice(0, at), mark, text.slice(at + query.length));
}

function setUpShelf() {
  const query = (document.querySelector("[data-query]")?.dataset.query || "").toLowerCase();
  for (const stage of document.querySelectorAll("[data-model]")) {
    const model = build(stage);
    if (!query) continue;
    markTitle(stage.closest("a").querySelector(".display"), query);
    const lower = stage.dataset.text.toLowerCase();
    for (let at = lower.indexOf(query); at >= 0; at = lower.indexOf(query, at + query.length)) {
      for (const word of model?.words || []) {
        if (word.start < at + query.length && word.end > at) word.lit = true;
      }
    }
  }
}

function wrapWords(body) {
  const spans = [];
  let text = "";
  for (const block of body.querySelectorAll("p")) {
    if (text) text += "\n\n";
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node, index) => {
      if (index) text += "\n";
      node.replaceWith(...node.data.split(/(\s+)/).map((part) => {
        text += part;
        if (!letters(part).length) return part;
        const span = document.createElement("span");
        span.className = "w";
        span.textContent = part;
        spans.push(span);
        return span;
      }));
    });
  }
  return { spans, text };
}

function setUpTools() {
  const links = [...document.querySelectorAll(".tools a")];
  if (!links.length) return;
  const show = (id) => {
    for (const link of links) {
      const chosen = link.hash === `#${id}`;
      document.querySelector(link.hash).hidden = !chosen;
      if (chosen) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  };
  for (const link of links) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      history.replaceState(null, "", link.hash);
      show(link.hash.slice(1));
    });
  }
  const wanted = links.find((link) => link.hash === location.hash) || links[0];
  show(wanted.hash.slice(1));
}

function setUpNote() {
  const body = document.querySelector(".body");
  const stage = document.querySelector("[data-note]");
  if (!body || !stage) return;
  const { spans, text } = wrapWords(body);
  const model = build(stage, text);

  const compare = (said) => {
    const used = new Set(said.split(/\s+/).map(plain).filter((word) => (word.length > 2 || /\d/.test(word)) && !COMMON.has(word)));
    let count = 0;
    spans.forEach((span, index) => {
      const lit = used.has(plain(span.textContent));
      span.classList.toggle("is-lit", lit);
      if (model?.words[index]) model.words[index].lit = lit;
      count += lit ? 1 : 0;
    });
    return count;
  };

  if (model) {
    model.onscan = (head) => {
      spans.forEach((span, index) => span.classList.toggle("is-lit", head < 0 || Math.abs(index - head) < 4));
    };
    body.addEventListener("pointerover", (event) => {
      if (event.pointerType !== "touch") model.touched = spans.indexOf(event.target);
    });
    body.addEventListener("pointerleave", () => { model.touched = -1; });
  }

  const answer = document.querySelector("[data-answer]");
  if (answer && compare(answer.textContent)) document.querySelector(".evidence").hidden = false;

  for (const details of document.querySelectorAll(".quiz details")) {
    details.addEventListener("toggle", () => {
      if (details.open) compare(details.querySelector(".said").textContent);
      else if (!document.querySelector(".quiz details[open]")) compare("");
    });
  }

  const tags = document.querySelector(".tags");
  if (tags) {
    tags.replaceChildren(...tags.textContent.split(",").map((tag) => tag.trim()).filter(Boolean).map((tag) => {
      const label = document.createElement("span");
      label.dir = "auto";
      label.textContent = tag;
      return label;
    }));
  }
}

function setUpWriting() {
  const stage = document.querySelector("[data-live]");
  if (!stage) return;
  const field = document.getElementById("id_body");
  document.querySelectorAll("#id_title, #id_body").forEach((input) => { input.dir = "auto"; });
  const sample = stage.dataset.sample;
  const model = build(stage, field.value || sample);
  const count = document.querySelector("[data-count]");
  const plural = (total, name) => `${total} ${name}${total === 1 ? "" : "s"}`;
  const showCount = () => {
    const words = readWords(field.value);
    count.textContent = words.length
      ? `${plural(words.length, "word")}, ${plural(words.reduce((sum, word) => sum + word.length, 0), "letter")}`
      : "";
  };
  showCount();
  field.addEventListener("input", () => {
    model?.setText(field.value || sample);
    showCount();
  });
}

function setUpAskAll() {
  const field = document.getElementById("question");
  if (!field) return;
  field.dir = "auto";
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    field.form.requestSubmit();
  });
  field.addEventListener("input", () => {
    const asked = field.value.split(/\s+/).map(plain).filter((word) => word.length > 2 && !COMMON.has(word));
    for (const model of models.values()) {
      for (const word of model.words) {
        const text = plain(word.text);
        word.lit = asked.some((part) => text.includes(part));
      }
    }
  });
}

function setUpGoodbye() {
  const stage = document.querySelector("[data-goodbye]");
  if (!stage) return;
  const model = build(stage);
  const button = document.querySelector(".goodbye button");
  for (const name of ["pointerenter", "focus"]) button.addEventListener(name, () => model?.fall(true));
  for (const name of ["pointerleave", "blur"]) button.addEventListener(name, () => model?.fall(false));
}

function setUpWaiting() {
  for (const form of document.querySelectorAll("form[data-ai]")) {
    form.addEventListener("submit", (event) => {
      if (document.body.dataset.busy) {
        event.preventDefault();
        return;
      }
      document.body.dataset.busy = "true";
      const button = form.querySelector("button");
      button.textContent = form.dataset.ai;
      button.setAttribute("aria-disabled", "true");
      [...models.values()].forEach((model, index) => model.startScan(index * 350));
    });
  }
  addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}

setUpTools();
setUpShelf();
setUpNote();
setUpWriting();
setUpAskAll();
setUpGoodbye();
setUpWaiting();
