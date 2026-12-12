(function(root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.VSHMomentOfInertiaModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function() {
  "use strict";
  var EPS = 1e-10;
  var SHAPES = Object.freeze({
    point: Object.freeze({label:"Point mass",formula:"I = md²",geometry:"point",description:"A particle's entire mass is at perpendicular distance d from the selected axis."}),
    ring: Object.freeze({label:"Thin ring / hoop",formula:"I_CM = MR²",geometry:"ring",description:"A thin ring has its mass concentrated at radius R from the symmetry axis."}),
    disk: Object.freeze({label:"Solid disc / cylinder",formula:"I_CM = ½MR²",geometry:"disk",description:"A uniform solid disc or cylinder rotates about its central symmetry axis."}),
    solidSphere: Object.freeze({label:"Solid sphere",formula:"I_CM = ⅖MR²",geometry:"sphere",description:"A uniform solid sphere rotates about a diameter through its centre."}),
    hollowSphere: Object.freeze({label:"Thin spherical shell",formula:"I_CM = ⅔MR²",geometry:"shell",description:"A thin uniform spherical shell rotates about a diameter."}),
    rod: Object.freeze({label:"Uniform thin rod",formula:"I_CM = ML²/12",geometry:"rod",description:"A uniform thin rod rotates about an axis perpendicular to its length."})
  });
  function finite(value,name){var n=Number(value);if(!Number.isFinite(n))throw new TypeError(name+" must be a finite number.");return n;}
  function positive(value,name){var n=finite(value,name);if(n<=0)throw new RangeError(name+" must be greater than zero.");return n;}
  function nonNegative(value,name){var n=finite(value,name);if(n<0)throw new RangeError(name+" cannot be negative.");return n;}
  function fmt(value,digits){return Number(value).toFixed(digits==null?3:digits);}
  function calculate(input){
    var p=input||{},shape=String(p.shape||"disk"),definition=SHAPES[shape];
    if(!definition)throw new RangeError("Unknown mass distribution: "+shape);
    var mass=positive(p.mass==null?2:p.mass,"mass");
    var dimension=positive(p.dimension==null?(shape==="rod"?2:.8):p.dimension,shape==="rod"?"length":"radius");
    var offset=nonNegative(p.offset==null?0:p.offset,"axis offset");
    var torque=finite(p.torque==null?0:p.torque,"net torque");
    var omega=finite(p.omega==null?0:p.omega,"angular velocity");
    var axisMode=String(p.axisMode||(shape==="point"?"parallel":"cm"));
    if(axisMode!=="cm"&&axisMode!=="parallel"&&axisMode!=="end")throw new RangeError("Unknown rotation-axis selection: "+axisMode);
    if(axisMode==="end"&&shape!=="rod")throw new RangeError("The end axis is available only for a uniform thin rod.");
    var iCM=shape==="point"?0:
      shape==="ring"?mass*dimension*dimension:
      shape==="disk"?.5*mass*dimension*dimension:
      shape==="solidSphere"?.4*mass*dimension*dimension:
      shape==="hollowSphere"?(2/3)*mass*dimension*dimension:
      mass*dimension*dimension/12;
    var distanceToAxis=axisMode==="cm"?0:axisMode==="end"?dimension/2:offset;
    var shiftAddition=mass*distanceToAxis*distanceToAxis;
    var inertia=shape==="point"?shiftAddition:iCM+shiftAddition;
    var angularAcceleration=inertia>EPS?torque/inertia:(Math.abs(torque)<=EPS?0:null);
    var rotationalKE=.5*inertia*omega*omega;
    var angularMomentum=inertia*omega;
    var period=Math.abs(omega)>EPS?2*Math.PI/Math.abs(omega):null;
    var rpm=omega*60/(2*Math.PI);
    var axisLabel=axisMode==="cm"?"through the centre of mass":axisMode==="end"?"through one end of the rod":"parallel to the CM axis";
    var summary=inertia<=EPS?
      "The selected axis passes through an ideal point mass, so its moment of inertia is zero.":
      Math.abs(torque)<=EPS?
        definition.label+" about an axis "+axisLabel+". Zero net torque means zero angular acceleration.":
        definition.label+" about an axis "+axisLabel+". The net torque produces angular acceleration in the "+(torque>0?"positive":"negative")+" rotational direction.";
    var caution=shape==="point"&&axisMode==="cm"?
      "An ideal point particle has I = 0 about an axis through itself. A finite applied torque about that same axis is not a valid rigid-body input.":
      axisMode==="parallel"?
        "The parallel-axis theorem is valid for an axis parallel to the corresponding axis through the centre of mass: I = I_CM + Md².":
        "Use the stated axis orientation with the standard-body formula. Moment of inertia changes when the axis changes.";
    var formulas=[definition.formula,"I = I_CM + Md²","τ_net = Iα","K_rot = ½Iω²","L = Iω"];
    if(shape==="rod"&&axisMode==="end")formulas.push("I_end = ML²/3");
    return Object.freeze({
      shape:shape,label:definition.label,geometry:definition.geometry,
      formula:axisMode==="cm"?definition.formula:axisMode==="end"?"I_end = I_CM + M(L/2)² = ML²/3":shape==="point"?"I = Md²":definition.formula+" + Md²",
      summary:summary,concept:definition.description,caution:caution,formulas:Object.freeze(formulas),
      values:Object.freeze({mass:mass,dimension:dimension,offset:offset,axisMode:axisMode,distanceToAxis:distanceToAxis,iCM:iCM,shiftAddition:shiftAddition,inertia:inertia,torque:torque,angularAcceleration:angularAcceleration,omega:omega,rotationalKE:rotationalKE,angularMomentum:angularMomentum,period:period,rpm:rpm}),
      metrics:Object.freeze([
        ["Moment of inertia about selected axis",fmt(inertia,4)+" kg·m²"],
        ["Moment of inertia about CM",fmt(iCM,4)+" kg·m²"],
        ["Parallel-axis addition Md²",fmt(shiftAddition,4)+" kg·m²"],
        ["Angular acceleration",angularAcceleration===null?"Undefined (I = 0)":fmt(angularAcceleration,3)+" rad/s²"],
        ["Rotational kinetic energy",fmt(rotationalKE,3)+" J"],
        ["Angular momentum",fmt(angularMomentum,3)+" kg·m²/s"],
        ["Time period",period===null?"Not rotating":fmt(period,3)+" s"],
        ["Rotation rate",fmt(rpm,2)+" rpm"]
      ])
    });
  }
  function getShapes(){return Object.keys(SHAPES).map(function(id){return{id:id,label:SHAPES[id].label,formula:SHAPES[id].formula};});}
  return Object.freeze({calculate:calculate,getShapes:getShapes,EPS:EPS});
});