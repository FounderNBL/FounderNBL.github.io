(() => {
  const room = new URL("https://kidz.newbeansland.org/kids-learn.html");
  room.hash = location.hash;
  location.replace(room.href);
})();
