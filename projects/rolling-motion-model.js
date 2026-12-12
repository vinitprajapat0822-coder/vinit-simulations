(function(root,factory){
  "use strict";
  var api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.VSHRollingMotionModel=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  var EPS=1e-10, PURE_ROLL_TOLERANCE=0.02, G_DEFAULT=9.81;
  var BODIES=Object.freeze({
    hoop:Object.freeze({label:"Thin hoop / ring",beta:1,formula:"I = mR²"}),
    cylinder:Object.freeze({label:"Solid cylinder / disc",beta:.5,formula:"I = ½mR²"}),
    solidSphere:Object.freeze({label:"Solid sphere",beta:.4,formula:"I = ⅖mR²"}),
    hollowSphere:Object.freeze({label:"Thin spherical shell",beta:2/3,formula:"I = ⅔mR²"})
  });
  function finite(value,name){var n=Number(value);if(!Number.isFinite(n))throw new TypeError(name+" must be finite.");return n;}
  function positive(value,name){var n=finite(value,name);if(n<=0)throw new RangeError(name+" must be greater than zero.");return n;}
  function nonNegative(value,name){var n=finite(value,name);if(n<0)throw new RangeError(name+" cannot be negative.");return n;}
  function fmt(value,digits){return Number(value).toFixed(digits==null?3:digits);}
  function calculate(input){
    var p=input||{},shape=String(p.shape||"cylinder"),body=BODIES[shape];
    if(!body)throw new RangeError("Unknown rolling body: "+shape);
    var mass=positive(p.mass==null?2:p.mass,"mass");
    var radius=positive(p.radius==null?.35:p.radius,"radius");
    var speed=nonNegative(p.speed==null?4:p.speed,"centre speed");
    var omega=nonNegative(p.omega==null?speed/radius:p.omega,"angular speed");
    var theta=finite(p.theta==null?25:p.theta,"incline angle");
    if(theta<0||theta>=90)throw new RangeError("incline angle must be between 0 and 90 degrees.");
    var muStatic=nonNegative(p.muStatic==null?.8:p.muStatic,"static friction coefficient");
    var height=nonNegative(p.height==null?1.5:p.height,"vertical drop");
    var gravity=positive(p.gravity==null?G_DEFAULT:p.gravity,"gravity");
    var beta=body.beta,inertia=beta*mass*radius*radius;
    var requiredOmega=speed/radius,contactSlip=speed-radius*omega,topSpeed=speed+radius*omega;
    var pureRolling=Math.abs(contactSlip)<=PURE_ROLL_TOLERANCE;
    var translationalKE=.5*mass*speed*speed;
    var rotationalKE=.5*inertia*omega*omega;
    var totalKE=translationalKE+rotationalKE;
    var rotationalShare=totalKE>EPS?rotationalKE/totalKE:0;
    var translationalShare=totalKE>EPS?translationalKE/totalKE:0;

    var angleRad=theta*Math.PI/180;
    var sin=Math.sin(angleRad),cos=Math.cos(angleRad);
    var normalForce=mass*gravity*cos;
    var inclineAcceleration=gravity*sin/(1+beta);
    var angularAcceleration=inclineAcceleration/radius;
    var staticFrictionRequired=beta/(1+beta)*mass*gravity*sin;
    var muRequired=normalForce>EPS?staticFrictionRequired/normalForce:Infinity;
    var frictionMargin=muStatic-muRequired;
    var noSlipPossible=muStatic+EPS>=muRequired;
    var dropSpeed=Math.sqrt(2*gravity*height/(1+beta));
    var dropOmega=dropSpeed/radius;
    var dropTransKE=.5*mass*dropSpeed*dropSpeed;
    var dropRotKE=.5*inertia*dropOmega*dropOmega;
    var dropTotalKE=dropTransKE+dropRotKE;

    var kinematicSummary=pureRolling?
      "The contact point is instantaneously at rest relative to the ground: pure rolling is satisfied.":
      contactSlip>0?
        "The contact point slips forward relative to the ground because centre translation is faster than the matching spin.":
        "The contact point slips backward relative to the ground because spin is faster than the matching translation.";
    var frictionSummary=noSlipPossible?
      "Available static friction is sufficient for pure rolling down this incline.":
      "Available static friction is below the minimum required value; pure rolling cannot be maintained from rest in this ideal incline model.";
    var frictionDetail=noSlipPossible?
      "Required uphill static friction = "+fmt(staticFrictionRequired,2)+" N; normal force = "+fmt(normalForce,2)+" N.":
      "Required static friction = "+fmt(staticFrictionRequired,2)+" N, but the available static limit is "+fmt(muStatic*normalForce,2)+" N.";
    var formula=body.formula+" · β = "+fmt(beta,3);
    return Object.freeze({
      shape:shape,label:body.label,beta:beta,formula:formula,
      pureRolling:pureRolling,noSlipPossible:noSlipPossible,
      kinematicSummary:kinematicSummary,frictionSummary:frictionSummary,frictionDetail:frictionDetail,
      values:Object.freeze({
        mass:mass,radius:radius,speed:speed,omega:omega,theta:theta,muStatic:muStatic,height:height,gravity:gravity,
        inertia:inertia,requiredOmega:requiredOmega,contactSlip:contactSlip,topSpeed:topSpeed,
        translationalKE:translationalKE,rotationalKE:rotationalKE,totalKE:totalKE,
        translationalShare:translationalShare,rotationalShare:rotationalShare,
        normalForce:normalForce,inclineAcceleration:inclineAcceleration,angularAcceleration:angularAcceleration,
        staticFrictionRequired:staticFrictionRequired,muRequired:muRequired,frictionMargin:frictionMargin,
        dropSpeed:dropSpeed,dropOmega:dropOmega,dropTransKE:dropTransKE,dropRotKE:dropRotKE,dropTotalKE:dropTotalKE
      }),
      metrics:Object.freeze([
        ["Moment of inertia",fmt(inertia,4)+" kg·m²"],
        ["Contact-point slip speed",fmt(contactSlip,3)+" m/s"],
        ["Translational kinetic energy",fmt(translationalKE,3)+" J"],
        ["Rotational kinetic energy",fmt(rotationalKE,3)+" J"],
        ["Total kinetic energy",fmt(totalKE,3)+" J"],
        ["Incline acceleration",fmt(inclineAcceleration,3)+" m/s²"],
        ["Minimum static friction coefficient",fmt(muRequired,3)],
        ["Speed after vertical drop",fmt(dropSpeed,3)+" m/s"]
      ])
    });
  }
  function getBodies(){return Object.keys(BODIES).map(function(id){return{id:id,label:BODIES[id].label,beta:BODIES[id].beta,formula:BODIES[id].formula};});}
  return Object.freeze({calculate:calculate,getBodies:getBodies,G:G_DEFAULT,PURE_ROLL_TOLERANCE:PURE_ROLL_TOLERANCE,EPS:EPS});
});