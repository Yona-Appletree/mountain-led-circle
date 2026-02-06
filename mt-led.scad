intersection() {
  scale(0.001) translate([55000, 10]) import("./Mount_Hood.stl");
  cylinder(h=1000, r=300, $fn=6);
}
