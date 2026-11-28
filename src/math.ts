import katex from "katex";
import "katex/dist/katex.min.css";

/** Trusted, authored TeX only; HTML commands and external resources stay disabled. */
export function renderFormula(element: HTMLElement, formula: string) {
  katex.render(formula, element, {
    displayMode: element.tagName === "DIV",
    throwOnError: true,
    trust: false,
    output: "htmlAndMathml",
  });
}
export function renderMath(root: ParentNode) {
  for (const element of root.querySelectorAll<HTMLElement>("[data-tex]")) {
    renderFormula(element, element.dataset.tex!);
  }
}
