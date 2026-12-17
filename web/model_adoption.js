// Long-wait model: 250 small decision trees exported by notebooks/05_adoption_export.py.
// Returns the probability that a listed animal is still waiting after 100 days.
const Adoption = (() => {
  let model = null;
  async function load(url = "assets/adoption_model.json") {
    if (!model) model = await (await fetch(url)).json();
    return model;
  }
  // node = [feature, threshold, left, right, missingGoesLeft, isLeaf, value]
  function raw(x) {
    let s = model.baseline;
    for (const t of model.trees) {
      let n = t[0];
      while (!n[5]) {
        const v = x[n[0]];
        n = t[(Number.isNaN(v) ? n[4] : v <= n[1]) ? n[2] : n[3]];
      }
      s += n[6];
    }
    return s;
  }
  const prob = (x) => 1 / (1 + Math.exp(-raw(x)));
  // profile: plain object keyed by feature name; anything missing counts as unknown.
  function vector(p) {
    return model.features.map((f) => (p[f] === undefined || p[f] === null || p[f] === "" ? NaN : Number(p[f])));
  }
  function score(profile) { return prob(vector(profile)); }
  // Which tenth of the validation animals this score falls in (1 = least likely to wait, 10 = most).
  function decile(p) { return 1 + model.score_deciles.filter((q) => p > q).length; }
  return { load, score, prob, decile, vector, get cv() { return model.cv; }, get features() { return model.features; } };
})();
if (typeof module !== "undefined") module.exports = Adoption;
