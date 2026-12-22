/** Prints a page of HTML through the browser's own print dialog. Scripts in it never run. */
export function printHtml(title: string, body: string, css = "") {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  frame.srcdoc = `<style>${css}</style>${body}`;
  frame.onload = () => {
    const page = frame.contentWindow!;
    page.document.title = title;
    page.onafterprint = () => frame.remove();
    page.print();
  };
  document.body.append(frame);
}
