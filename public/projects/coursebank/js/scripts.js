// Point the arrow up while a question is open.
$(document).on("show.bs.collapse hide.bs.collapse", ".accordion-collapse", function (e) {
  $(this).closest(".accordion-item").find(".icon-container i")
    .attr("class", "bi bi-chevron-" + (e.type === "show" ? "up" : "down"));
});
