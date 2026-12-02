// What the asset step makes (tools/assets/README.md, docs/notes/characters.md).
// A body: `parts` are outfit files merged onto the house skeleton; `head` and
// `hands` name the full body they are cut from; `lods` the triangle budget of
// each level of detail; `joints` "full" (53) or "nofingers" (23); `tex` the
// largest side of an image; `hue.to` the degrees the cloth's hue moves to;
// `atlas` packs the images into one. `like` copies another recipe first.
export const BODIES = {
  tanker:  { parts: ["Male_Ranger"], head: "Superhero_Male_FullBody", hands: "Superhero_Male_FullBody",
             lods: { main: 16000 }, joints: "full", tex: 1024, hue: { to: 45 } },
  standin: { like: "tanker", lods: { near: 3000, far: 800 }, joints: "nofingers", tex: 512, atlas: true },
};
