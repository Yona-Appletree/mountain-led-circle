color([.7, .7, .7]) render(convexity=6) intersection() {
      //scale(0.001) 
      //translate([55000, 10]) 
      import("generated/mt_hood_model.stl");
      cylinder(h=1000, r=100, $fn=6);
    }
