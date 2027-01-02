(() => {
  const api = window.streetProjects;
  const { escape: e, asset, poster } = api;
  let current, activeRender = 0;
  const cornerLabels = { city: "城市", east: "经度范围", district: "主街区", street: "子街区", north: "纬度范围" };
  const fresh = () => ({
    id: crypto.randomUUID(), status: "draft", tiles: [], title: "", description: "", district: "",
    corners: { city: "CHANGSHA", east: "", district: "", street: "", north: "" }
  });
  const link = (step, project = current) => "#studio&step=" + step + (project ? "&id=" + project.id : "");
  const go = step => { location.hash = link(step); };
  const field = (label, name, value, attrs = "", type = "text") =>
    `<label class="studio-field">${label}<input name="${name}" type="${type}" value="${e(value)}" ${attrs}></label>`;
  const button = (label, action, secondary = false) =>
    `<button type="button" class="album-button${secondary ? " album-secondary" : ""}" data-act="${action}">${label}</button>`;
  const sourceReady = tile => tile.source && Number.isFinite(tile.source.lat) && Number.isFinite(tile.source.lng);
  const valid = project => project.tiles.length && project.tiles.every(tile => tile.hint.trim() && sourceReady(tile));
  const stepTitle = (title, intro = "") => `<h1>${title}</h1>${intro ? `<p class="album-hint">${intro}</p>` : ""}`;
  async function save() {
    current.updated = Date.now();
    await api.save(current);
  }
  function insert(tile) {
    const index = current.tiles.length;
    current.tiles.push({
      ...tile, id: crypto.randomUUID(), hint: "", size: 17, x: 24 + (index % 4) * 17,
      y: 31 + (Math.floor(index / 4) % 3) * 18, rotate: [-8, 5, -3, 9][index % 4]
    });
  }
  function source(record) {
    return { name: record.sign || record.street, lat: record.lat, lng: record.lng, original: asset(record.photoImage) };
  }
  const setField = (form, name, value) => { form.elements.namedItem(name).value = value; };

  async function show(params, context) {
    const { content, all, geo, found } = context;
    const ticket = ++activeRender;
    const requested = params.get("id");
    const step = params.get("step") || "list";
    const view = document.createElement("section");
    view.className = "studio-view";
    view.innerHTML = '<p role="status">正在打开我的创作…</p>';
    content.replaceChildren(view);
    try {
      if (step === "list") {
        current = null;
        const projects = (await api.list()).sort((a, b) => b.updated - a.updated);
        if (ticket !== activeRender || !view.isConnected) return;
        view.innerHTML = `${stepTitle("我的创作。", "把你收集的字片，或亲手拍下的招牌，拼成自己的谜底。")}
        <div class="studio-top"><a class="album-button" href="#studio&step=pick">＋ 创作自己的谜底</a></div>
        ${["draft", "published"].map(status => `<section><h2>${status === "draft" ? "我的草稿" : "已发布谜底"}</h2>
          <div class="studio-projects">${projects.filter(project => project.status === status).map(project => `<article>${poster(project)}<h3>${e(project.title || "未命名谜底")}</h3>
          <a href="${link(status === "draft" ? "edit" : "preview", project)}">${status === "draft" ? "继续编辑" : "查看谜底"} →</a>
          <button type="button" data-project="${project.id}" data-operation="${status === "draft" ? "delete" : "unpublish"}">${status === "draft" ? "删除草稿" : "撤回发布"}</button></article>`).join("") || "<p class=\"album-hint\">这里还没有作品。</p>"}</div></section>` ).join("")}<p role="status" class="studio-status"></p>`;
        view.addEventListener("click", async event => {
          const control = event.target.closest("[data-project]");
          if (!control) return;
          const project = projects.find(item => item.id === control.dataset.project);
          const deleting = control.dataset.operation === "delete";
          if (deleting && !confirm("确定删除这份草稿？")) return;
          control.disabled = true;
          try {
            if (deleting) await api.remove(project.id);
            else await api.save({ ...project, status: "draft", updated: Date.now() });
            if (view.isConnected) show(params, context);
          } catch { error("操作失败，请检查浏览器存储。"); control.disabled = false; }
        });
        return;
      }
      const project = requested && current?.id !== requested ? await api.get(requested) : requested ? current : fresh();
      if (ticket !== activeRender || !view.isConnected) return;
      if (!project) { location.hash = "studio"; return; }
      current = project;
      if (!requested) {
        await save();
        if (ticket === activeRender && view.isConnected) location.replace(link(step));
        return;
      }
      if (project.status === "published" && !["preview", "success"].includes(step)) { go("preview"); return; }
      const breadcrumbs = (label, destination) => `<a href="${destination}">← ${label}</a>`;
      if (step === "pick") {
        const choices = all.filter(tile => found.has(tile.key) && geo.tiles[tile.key]);
        view.innerHTML = `${breadcrumbs("返回我的创作", "#studio")}${stepTitle("选择这次要使用的字片。")}
          <form><div class="studio-pick">${choices.map(tile => `<label><input type="checkbox" name="glyph" value="${tile.key}" ${project.tiles.some(item => item.key === tile.key) ? "disabled checked" : ""}><img src="${asset(geo.tiles[tile.key].tileImage)}" alt="${e(tile.c)}"><span>${e(tile.c)}</span></label>`).join("") || "<p>还没有收集字片，可以上传自己的街拍照片。</p>"}</div>
          <div class="studio-actions">${button("＋ 上传照片截字", "upload", true)}<button class="album-button">进入拼贴工作台 →</button></div></form>`;
        formHandler(async form => {
          for (const key of form.getAll("glyph")) {
            const entry = geo.tiles[key];
            insert({ key, image: asset(entry.tileImage), glyph: entry.text, source: source(entry) });
          }
          if (!project.tiles.length) throw Error("请先选择一个字片或上传照片。");
          await save(); go("edit");
        });
        action("upload", () => go("upload"));
      } else if (step === "upload") {
        view.innerHTML = `${breadcrumbs("返回字片选择", link("pick"))}${stepTitle("上传你的街头照片。", "从原始照片中框选想要使用的字。")}
          <label class="studio-drop"><strong>拖入照片，或点击选择</strong><input type="file" accept="image/*"></label>
          <div class="studio-actions">${button("使用示例照片", "sample", true)}</div>`;
        const drop = view.querySelector(".studio-drop");
        const file = drop.querySelector("input");
        file.addEventListener("change", () => file.files[0] && attempt(() => loadPhoto(file.files[0])));
        drop.addEventListener("dragover", event => { event.preventDefault(); drop.dataset.over = ""; });
        drop.addEventListener("dragleave", () => delete drop.dataset.over);
        drop.addEventListener("drop", event => {
          event.preventDefault(); delete drop.dataset.over;
          if (event.dataTransfer.files[0]) attempt(() => loadPhoto(event.dataTransfer.files[0]));
        });
        action("sample", () => crop(asset(geo.tiles["006-01"].photoImage), geo.tiles["006-01"]));
        async function loadPhoto(file) {
          if (!file.type.startsWith("image/")) throw Error("请选择图片文件。");
          const url = URL.createObjectURL(file);
          try {
            const image = new Image();
            image.src = url;
            await image.decode();
            if (!view.isConnected) return;
            const canvas = document.createElement("canvas");
            const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
            canvas.width = Math.round(image.naturalWidth * scale);
            canvas.height = Math.round(image.naturalHeight * scale);
            canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
            crop(canvas.toDataURL("image/jpeg", .88));
          } finally { URL.revokeObjectURL(url); }
        }
      } else if (step === "edit") {
        view.innerHTML = `${breadcrumbs("返回字片选择", link("pick"))}${stepTitle("拼贴你的谜底。", "拖动字片自由拼贴，也可以调整位置、大小和角度。")}
          <div class="studio-bench"><aside><h2>字片 <span>${project.tiles.length}</span></h2><div class="studio-strip">${project.tiles.map(tile => `<button type="button" data-choose="${tile.id}"><img src="${e(tile.image)}" alt=""><span>${e(tile.glyph)}<small>${tile.hint ? "提示已填" : "提示待填写"}</small></span></button>`).join("")}</div>
          <a href="${link("pick")}">＋ 从字集添加</a><a href="${link("upload")}">＋ 上传照片截字</a></aside>
          <div>${poster(project, "editor")}<details class="studio-corners"><summary>编辑四角文字</summary><div>${Object.entries(cornerLabels).map(([name, label]) => field(label, name, project.corners[name], 'maxlength="45"')).join("")}</div></details></div>
          <aside class="studio-properties"></aside></div>
          <div class="studio-actions">${button("保存草稿", "save", true)}${button("下一步 · 预览 →", "preview")}</div>`;
        const board = view.querySelector(".studio-poster");
        const properties = view.querySelector(".studio-properties");
        let selected = project.tiles[0];
        function paint() {
          for (const item of project.tiles) {
            const piece = board.querySelector(`[data-piece="${item.id}"]`);
            for (const name of ["x", "y", "size", "rotate"]) piece.style.setProperty("--" + (name === "rotate" ? "rotation" : name), item[name] + (name === "rotate" ? "deg" : "%"));
            piece.setAttribute("aria-pressed", String(item === selected));
          }
        }
        function select(tile) {
          selected = tile;
          paint();
          properties.innerHTML = tile ? `<h2>编辑所选字片 · ${e(tile.glyph)}</h2>
            ${[["x", "横向位置", 5, 95], ["y", "纵向位置", 5, 95], ["size", "大小", 6, 46], ["rotate", "旋转", -180, 180]].map(([name, label, min, max]) => field(label, name, tile[name], `min="${min}" max="${max}"`, "range")).join("")}
            <button type="button" data-turn="-5">向左旋转</button> <button type="button" data-turn="5">向右旋转</button>
            <div class="studio-hint-link"><p>字片提示 ${project.tiles.filter(item => item.hint.trim()).length}/${project.tiles.length}</p>${button("编辑提示", "hint-one")}<a class="studio-all-hints" href="${link("hints")}">查看全部提示 →</a></div><button type="button" data-remove>移除字片</button>` : "<p>先添加至少一个字片。</p>";
        }
        select(selected);
        const redraw = () => {
          board.querySelector(".studio-city").textContent = project.corners.city;
          board.querySelector(".studio-east").textContent = project.corners.east;
          board.querySelector(".studio-north").textContent = project.corners.north;
          board.querySelector(".studio-district small").textContent = project.corners.street;
          board.querySelector(".studio-district span").textContent = project.corners.district;
        };
        view.querySelector(".studio-corners").addEventListener("input", event => {
          project.corners[event.target.name] = event.target.value; redraw();
        });
        properties.addEventListener("input", event => {
          if (event.target.type !== "range") return;
          selected[event.target.name] = Number(event.target.value);
          paint();
        });
        properties.addEventListener("submit", event => {
          event.preventDefault();
          const tile = selected;
          const hint = new FormData(event.target).get("hint").trim();
          attempt(async () => {
            tile.hint = hint;
            await save();
            const row = view.querySelector(`[data-choose="${tile.id}"] small`);
            row.textContent = hint ? "提示已填" : "提示待填写";
            if (selected === tile) select(tile);
            error("提示已保存。");
          });
        });
        view.addEventListener("click", event => {
          if (event.target.matches('[data-act="hint-one"]')) {
            properties.innerHTML = `<h2>线索编辑 · ${e(selected.glyph)}</h2><p class="album-hint">真实来源（仅作者可见）</p><p>${e(selected.source.name)}</p>
              <form><label class="studio-field">给寻找者的提示<textarea maxlength="360" name="hint" placeholder="描述周围环境，给寻找者一个方向。">${e(selected.hint)}</textarea></label>
              <button class="album-button">保存该字提示</button></form><button type="button" data-edit-piece>返回字片编辑</button>`;
            properties.querySelector("textarea").focus();
          }
          if (event.target.matches("[data-edit-piece]")) select(selected);
          const corner = event.target.closest("[data-corner]");
          if (corner) {
            const editor = view.querySelector(".studio-corners");
            editor.open = true;
            editor.querySelector(`[name="${corner.dataset.corner}"]`).focus();
          }
          const choice = event.target.closest("[data-choose], [data-piece]");
          if (choice && selected?.id !== (choice.dataset.choose || choice.dataset.piece)) select(project.tiles.find(item => item.id === (choice.dataset.choose || choice.dataset.piece)));
          if (event.target.matches("[data-turn]")) {
            selected.rotate = Math.max(-180, Math.min(180, selected.rotate + Number(event.target.dataset.turn)));
            properties.querySelector('[name="rotate"]').value = selected.rotate;
            paint();
          }
          if (event.target.matches("[data-remove]")) attempt(async () => {
            project.tiles = project.tiles.filter(tile => tile !== selected);
            await save(); show(params, context);
          });
        });
        board.addEventListener("pointerdown", event => {
          const piece = event.target.closest("[data-piece]");
          if (!piece || event.button !== 0) return;
          const tile = project.tiles.find(item => item.id === piece.dataset.piece);
          if (selected !== tile) select(tile);
          const rect = board.getBoundingClientRect();
          const origin = { x: event.clientX, y: event.clientY, tileX: tile.x, tileY: tile.y };
          drag(piece, event, move => {
            tile.x = Math.round(Math.max(5, Math.min(95, origin.tileX + (move.clientX - origin.x) * 100 / rect.width)));
            tile.y = Math.round(Math.max(5, Math.min(95, origin.tileY + (move.clientY - origin.y) * 100 / rect.height)));
            const xControl = properties.querySelector('[name="x"]');
            const yControl = properties.querySelector('[name="y"]');
            if (xControl && yControl) { xControl.value = tile.x; yControl.value = tile.y; }
            paint();
          });
        });
        action("save", async () => { await save(); error("草稿已保存。"); });
        action("preview", async () => { await save(); go("preview"); });
      } else if (step === "hints") {
        view.innerHTML = `${breadcrumbs("返回拼贴工作台", link("edit"))}${stepTitle("为每个字片写提示。")}
          <form class="studio-hints">${project.tiles.map(tile => `<label class="studio-field"><span><img src="${e(tile.image)}" alt="">「${e(tile.glyph)}」的寻字提示</span><textarea name="${tile.id}" maxlength="360" placeholder="可以描述店门、招牌或附近的地标。">${e(tile.hint)}</textarea></label>`).join("")}
          <div class="studio-actions"><button class="album-button">保存提示 →</button></div></form>`;
        formHandler(async form => {
          for (const tile of project.tiles) tile.hint = form.get(tile.id).trim();
          await save(); go("edit");
        });
      } else if (step === "preview") {
        const published = project.status === "published";
        view.innerHTML = `${breadcrumbs(published ? "返回我的创作" : "返回创作编辑", published ? "#studio" : link("edit"))}
          ${stepTitle(published ? e(project.title) : "发布前，检查一次。")}
          <div class="studio-preview">${poster(project)}<form><h2>玩家谜底信息</h2>
          ${field("谜底名称", "title", project.title, 'required maxlength="48"')}
          <label class="studio-field">给探索者的一句话<textarea name="description" maxlength="360">${e(project.description)}</textarea></label>
          ${field("所属街区", "district", project.district, 'required maxlength="60"')}
          <p>${project.tiles.filter(tile => tile.hint.trim()).length} / ${project.tiles.length} 条寻字提示已完成</p>
          <p>${project.tiles.filter(sourceReady).length} / ${project.tiles.length} 个字片已关联来源位置</p>
          ${published ? '<a class="album-button" href="../square/player.html">前往谜底广场 →</a>' : '<div class="studio-actions"><a href="' + link("hints") + '">编辑寻字提示</a><button type="button" class="album-button album-secondary" data-act="savedraft">保存草稿</button><button class="album-button">发布到谜底广场 →</button></div>'}
          </form></div>`;
        const form = view.querySelector("form");
        if (published) for (const control of form.elements) control.disabled = true;
        else {
          function updateInfo() {
            for (const name of ["title", "description", "district"]) project[name] = form.elements.namedItem(name).value.trim();
          }
          form.addEventListener("input", updateInfo);
          action("savedraft", async () => { updateInfo(); await save(); error("草稿已保存。"); });
          formHandler(async () => {
            updateInfo();
            if (!project.title || !project.district || !valid(project)) throw Error("请填写谜底名称、所属街区，以及每个字片的提示和来源位置。");
            await api.save({ ...project, status: "published", updated: Date.now() });
            project.status = "published"; go("success");
          });
        }
      } else if (step === "success" && project.status === "published") {
        view.innerHTML = `<div class="studio-success"><img src="../riddles/assets/geo/complete-stamp.png" alt="">
          ${stepTitle("你的谜底已发布。", "可以在此浏览器的谜底广场中查看。")}<div class="studio-actions"><a class="album-button album-secondary" href="#studio">返回我的创作</a><a class="album-button" href="../square/player.html">前往谜底广场 →</a></div></div>`;
      } else { go("edit"); return; }
      view.insertAdjacentHTML("beforeend", '<p role="status" class="studio-status"></p>');
    } catch { error("暂时无法打开创作存档，请检查浏览器存储。"); }

    function error(message) {
      let status = view.querySelector(".studio-status");
      if (!status) {
        status = document.createElement("p");
        status.className = "studio-status";
        status.setAttribute("role", "status");
        view.append(status);
      }
      status.textContent = message;
    }
    async function attempt(task) {
      if (view.dataset.busy) return;
      view.dataset.busy = "";
      try { await task(); }
      catch (failure) { error(failure.name === "Error" ? failure.message : "操作未完成，请检查照片格式或浏览器存储。"); }
      finally { delete view.dataset.busy; }
    }
    function action(name, callback) {
      view.querySelector(`[data-act="${name}"]`).addEventListener("click", () => attempt(callback));
    }
    function formHandler(callback) {
      view.querySelector("form").addEventListener("submit", event => {
        event.preventDefault();
        attempt(() => callback(new FormData(event.currentTarget)));
      });
    }
    function crop(url, sample) {
      view.innerHTML = `${breadcrumbsForCrop()}${stepTitle("框选照片中的字。", "拖动选框改变位置，拖动右下角调整裁剪范围。")}
        <div class="studio-preview studio-crop-page"><div><div class="studio-crop"><img alt="待裁剪的照片" draggable="false"><div class="studio-crop-box"><button type="button" aria-label="拖动调整选框大小"></button></div></div>
        <div class="studio-crop-sliders">${[["x","横向起点"],["y","纵向起点"],["w","选框宽度"],["h","选框高度"]].map(([name, label]) => field(label, name, 0, 'min="0" max="100"', "range")).join("")}</div></div>
        <form><h2>字片预览</h2><canvas aria-label="实时裁剪预览"></canvas>
        ${field("选中的字", "glyph", sample?.text, 'required maxlength="12"')}
        ${field("店铺或地点名称", "shop", sample?.sign, 'required maxlength="80"')}
        <div class="studio-coordinates">${field("纬度", "lat", sample?.lat, 'required min="-85" max="85" step="any"', "number")}${field("经度", "lng", sample?.lng, 'required min="-180" max="180" step="any"', "number")}</div>
        ${button("在地图上选择位置", "pin", true)}<div class="studio-actions"><button class="album-button" disabled>保存字片并返回工作台 →</button></div></form></div>
        <p role="status" class="studio-status"></p>`;
      function breadcrumbsForCrop() { return `<a href="${link("pick")}">← 返回字片选择</a> <button class="studio-text-button" type="button" data-act="another">重新选择照片</button>`; }
      action("another", () => show(params, context));
      const image = view.querySelector(".studio-crop img");
      const canvas = view.querySelector("canvas");
      const box = view.querySelector(".studio-crop-box");
      const sliders = view.querySelector(".studio-crop-sliders");
      const area = { x: 28, y: 30, w: 44, h: 40 };
      function draw() {
        if (!image.naturalWidth) return;
        for (const [key, value] of Object.entries(area)) sliders.querySelector(`[name="${key}"]`).value = Math.round(value);
        Object.assign(box.style, { left: area.x + "%", top: area.y + "%", width: area.w + "%", height: area.h + "%" });
        const width = image.naturalWidth * area.w / 100;
        const height = image.naturalHeight * area.h / 100;
        const scale = Math.min(1, 500 / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext("2d").drawImage(image, image.naturalWidth * area.x / 100, image.naturalHeight * area.y / 100, width, height, 0, 0, canvas.width, canvas.height);
      }
      const constrain = (name, value) => Math.min({ x: 100 - area.w, y: 100 - area.h, w: 100 - area.x, h: 100 - area.y }[name], Math.max(["w", "h"].includes(name) ? 5 : 0, value));
      sliders.addEventListener("input", event => { area[event.target.name] = constrain(event.target.name, Number(event.target.value)); draw(); });
      box.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        const rect = image.getBoundingClientRect();
        const origin = { ...area };
        const resize = event.target.tagName === "BUTTON";
        drag(box, event, move => {
          const x = resize ? "w" : "x";
          const y = resize ? "h" : "y";
          area[x] = constrain(x, origin[x] + (move.clientX - event.clientX) * 100 / rect.width);
          area[y] = constrain(y, origin[y] + (move.clientY - event.clientY) * 100 / rect.height);
          draw();
        });
      });
      image.onload = () => { draw(); view.querySelector('button[type="submit"], form button:not([type])').disabled = false; };
      image.onerror = () => error("图片无法打开，请重新选择。");
      image.src = url;
      const form = view.querySelector("form");
      action("pin", () => window.studioMap.pick(
        Number(form.elements.lat.value || 28.205279), Number(form.elements.lng.value || 112.968749),
        (lat, lng) => { setField(form, "lat", lat.toFixed(6)); setField(form, "lng", lng.toFixed(6)); }
      ));
      formHandler(async fields => {
        const glyph = fields.get("glyph").trim();
        const name = fields.get("shop").trim();
        if (!glyph || !name) throw Error("请填写选中的字和店铺名称。");
        insert({ glyph, image: canvas.toDataURL("image/jpeg", .94), source: {
          name, lat: Number(fields.get("lat")), lng: Number(fields.get("lng")), original: url
        } });
        await save(); go("edit");
      });
    }
  }
  function drag(el, start, move) {
    const pointer = start.pointerId;
    el.setPointerCapture(pointer);
    const update = event => { if (event.pointerId === pointer) move(event); };
    const clear = event => {
      if (event.pointerId !== pointer) return;
      el.removeEventListener("pointermove", update);
      el.removeEventListener("lostpointercapture", clear);
    };
    el.addEventListener("pointermove", update);
    el.addEventListener("lostpointercapture", clear);
  }
  window.albumStudio = { show };
})();
