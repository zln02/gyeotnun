const filter = document.querySelector("#miss"),
  rows = [...document.querySelectorAll("details")];
function update() {
  let visible = 0;
  for (const row of rows) {
    row.hidden = filter.checked && !row.querySelector(".bad");
    if (!row.hidden) visible++;
  }
  document.querySelector("output").textContent = visible + "개 사례 표시 중";
}
filter.addEventListener("change", update);
update();
