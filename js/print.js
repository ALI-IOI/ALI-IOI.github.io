// The print button on the CV and the card; without JavaScript the browser's own print command does the same.
const button = document.getElementById("print");
button.hidden = false;
button.addEventListener("click", () => print());
