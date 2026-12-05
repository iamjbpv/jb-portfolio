document.addEventListener("DOMContentLoaded", function () {
  var menuToggle = document.getElementById("mobile-menu-toggle");
  var menuClose = document.getElementById("mobile-menu-close");
  var mobileMenu = document.getElementById("mobile-menu");

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      var current = mobileMenu.style.display;
      mobileMenu.style.display = current === "none" || current === "" ? "block" : "none";
      menuToggle.setAttribute("aria-expanded", mobileMenu.style.display === "block");
    });

    if (menuClose) {
      menuClose.addEventListener("click", function () {
        mobileMenu.style.display = "none";
        menuToggle.setAttribute("aria-expanded", "false");
      });
    }

    var menuLinks = mobileMenu.querySelectorAll("a");
    menuLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        mobileMenu.style.display = "none";
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  if (typeof Swiper === "undefined") {
    return;
  }

  var teamSlider = document.querySelector(".team-swiper");
  if (!teamSlider) {
    return;
  }

  new Swiper(".team-swiper", {
    slidesPerView: 1.1,
    spaceBetween: 20,
    speed: 600,
    loop: false,
    navigation: {
      nextEl: ".team-swiper-next",
      prevEl: ".team-swiper-prev",
    },
    breakpoints: {
      640: {
        slidesPerView: 1.5,
      },
      900: {
        slidesPerView: 2.3,
      },
      1200: {
        slidesPerView: 3.3,
      },
    },
  });
});
