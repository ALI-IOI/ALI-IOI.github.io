// The three reading paths: the same pages in a different order. Used by the build for paths.html and, when an address
// carries ?path=…, by js/site.js for the bar that leads to the next page.
export const PATHS = {
  quick: { name: "Two minutes", who: "One look at each project and nothing else.",
    pages: [["index.html", "The title page and the chapters"], ["workshop/structures.html", "Place an order and watch the structures move"], ["skills.html", "Each skill beside the code that shows it"]] },
  hiring: { name: "I’m hiring", who: "What was built, how it is tested, and the code itself.",
    pages: [["cv.html", "The CV, on one printed page"], ["projects/cafeteria.html", "A C++ server on hand-built data structures"], ["workshop/benchmarks.html", "What those structures cost, measured"], ["projects/infinite-approximation.html", "A formula parser and solver in C++"], ["projects/journal.html", "A JavaScript app with no framework"], ["skills.html", "Each skill beside the code that shows it"]] },
  professor: { name: "I’m a professor", who: "The mathematics, the algorithms and the measurements first.",
    pages: [["projects/infinite-approximation.html", "From a family of curves to its orthogonal trajectories"], ["workshop/trees.html", "The parser, one step at a time"], ["notes/measuring-a-right-angle.html", "Why the angle is measured and the slopes are not multiplied"], ["workshop/benchmarks.html", "Growth of each structure against theory"], ["projects/cafeteria.html", "The data-structures course project"], ["cv.html", "The CV"]] },
};
