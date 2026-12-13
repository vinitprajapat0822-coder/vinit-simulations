/* Vinit Simulation Hub — Activity Catalog */
/* cache-bust v20 - periodic table observatory route added */
const CATALOG = [
  // KINEMATICS (14)
  { id: "projectile", title: "Projectile Motion Lab", desc: "Trajectories, range, max height, flight time, target angles & minimum launch speed.", category: "kinematics", tags: "projectile trajectory launch angle gravity range", status: "live", url: "projects/projectile.html", icon: "🚀" },
  { id: "min-speed-target", title: "Minimum Speed to Hit Target", desc: "Find minimum launch speed, optimal angle and valid low/high trajectories. Includes negative target heights, gravity presets and live motion graphs.", category: "kinematics", tags: "minimum speed target projectile trajectory low angle high angle gravity graph", status: "live", url: "projects/min-speed-target.html", icon: "🎯" },
  { id: "kinematics-1d", title: "1D Motion Graphs", desc: "Live particle track, synchronized x-t/v-t/a-t graphs, slope and signed-area insights, turning points, distance travelled and time-at-position solving.", category: "kinematics", tags: "1d motion graphs velocity acceleration", status: "live", url: "projects/kinematics-1d.html", icon: "📈" },
  { id: "free-fall", title: "Free Fall & Gravity", desc: "Vertical free fall and upward/downward launch, gravity presets, synchronized height-velocity-acceleration graphs, impact telemetry and a JEE height-crossing solver.", category: "kinematics", tags: "free fall gravity acceleration", status: "live", url: "projects/free-fall.html", icon: "⬇️" },
  { id: "relative-motion", title: "Relative Velocity", desc: "Signed relative velocity, head-on closing speed and live JEE interpretation for two moving objects.", category: "kinematics", tags: "relative velocity boat river", status: "live", icon: "🛶" , url: "projects/relative-motion.html" },
  { id: "vectors-2d", title: "2D Vector Lab", desc: "Live vector components, resultant magnitude, direction and component-based JEE analysis.", category: "kinematics", tags: "vectors components magnitude direction", status: "live", url: "projects/vectors-2d.html", icon: "↗" },
  { id: "uniform-accel", title: "Uniform Acceleration", desc: "Live SUVAT values, displacement, terminal velocity, turning interval and JEE formula checks.", category: "kinematics", tags: "suvat equations acceleration", status: "live", url: "projects/uniform-accel.html", icon: "🏎️" },
  { id: "projectile-3d", title: "3D Projectile View", desc: "Projectile flight time, ideal range, peak height and launch-angle analysis with live JEE calculations.", category: "kinematics", tags: "3d projectile trajectory", status: "live", icon: "🌐" , url: "projects/projectile-3d.html" },
  { id: "motion-on-incline", title: "Motion on Incline", desc: "Incline normal force, downhill weight component, friction threshold and predicted acceleration.", category: "kinematics", tags: "incline plane acceleration friction", status: "live", url: "projects/motion-on-incline.html", icon: "📐" },
  { id: "motion-on-incline-3d", title: "3D Inclined Plane", desc: "Rapier3D rough-ramp simulation with a separate ideal incline-force reference and friction comparison.", category: "kinematics", tags: "3d inclined plane ramp block friction rapier", status: "live", icon: "🧱", url: "projects/3d-incline.html" },
  { id: "circular-motion-intro", title: "Uniform Circular Motion", desc: "Centripetal acceleration, angular speed, period and radial force with live JEE calculations.", category: "kinematics", tags: "circular motion centripetal", status: "live", icon: "🔄" , url: "projects/circular-motion-intro.html" },
  { id: "position-time", title: "Position-Time Graph Builder", desc: "Position-time graph with instantaneous slope, end position, average velocity and turning-time checks.", category: "kinematics", tags: "position time graph slope", status: "live", icon: "📊" , url: "projects/position-time.html" },
  { id: "velocity-time", title: "Velocity-Time Graph Lab", desc: "Velocity-time graph with signed displacement area, slope/acceleration and average-velocity analysis.", category: "kinematics", tags: "velocity time area displacement", status: "live", icon: "📉" , url: "projects/velocity-time.html" },
  { id: "river-boat", title: "River-Boat Problems", desc: "Across-river and drift-mode speed, crossing time, downstream drift and feasibility checks.", category: "kinematics", tags: "river boat relative velocity", status: "live", icon: "⛵" , url: "projects/river-boat.html" },
  { id: "projectile-air", title: "Projectile with Air Drag", desc: "Compare ideal and linear-drag trajectories with matching fixed-step range and flight-time estimates.", category: "kinematics", tags: "air resistance drag projectile", status: "live", icon: "🌬️" , url: "projects/projectile-air.html" },
  { id: "multi-stage", title: "Multi-stage Motion", desc: "Two-stage motion with continuous boundary velocity, stage displacements and total displacement.", category: "kinematics", tags: "multi stage kinematics", status: "live", icon: "🧩" , url: "projects/multi-stage.html" },

  // FORCES (8)
  { id: "newtons-laws", title: "Newton's Laws Explorer", desc: "Signed net force, mass, acceleration and Newton's second-law JEE checks.", category: "forces", tags: "newton laws force mass acceleration", status: "live", icon: "⚖️" , url: "projects/newtons-laws.html" },
  { id: "friction-lab", title: "Friction Lab", desc: "Applied-force threshold, normal reaction, limiting-friction check and model acceleration.", category: "forces", tags: "friction static kinetic coefficient", status: "live", icon: "🧱" , url: "projects/friction-lab.html" },
  { id: "inclined-plane-force", title: "Forces on Incline", desc: "Weight components, normal reaction, friction limit and signed acceleration along the incline.", category: "forces", tags: "incline forces normal friction", status: "live", icon: "⛰️" , url: "projects/inclined-plane-force.html" },
  { id: "atwood", title: "Atwood Machine", desc: "Ideal Atwood-machine acceleration, string tension, heavier-side direction and mass-difference analysis.", category: "forces", tags: "atwood machine pulley tension", status: "live", icon: "🔗" , url: "projects/atwood.html" },
  { id: "spring-force", title: "Hooke's Law & Springs", desc: "Hooke's law, angular frequency, time period, maximum speed and stored spring energy.", category: "forces", tags: "hooke spring force extension", status: "live", icon: "🌀" , url: "projects/spring-force.html" },
  { id: "tension-systems", title: "Tension in Strings", desc: "Signed elevator acceleration, cable tension, actual weight and apparent-weight comparison.", category: "forces", tags: "tension string systems", status: "live", icon: "🪢" , url: "projects/tension-systems.html" },
  { id: "pseudo-force", title: "Pseudo Force (Non-inertial)", desc: "Frame acceleration, opposite pseudo-force direction and inertial versus non-inertial frame checks.", category: "forces", tags: "pseudo force non inertial frame", status: "live", icon: "🚌" , url: "projects/pseudo-force.html" },
  { id: "force-equilibrium", title: "Force Equilibrium", desc: "Two-force resultant, components, direction and the equal-opposite equilibrant for JEE force balance.", category: "forces", tags: "equilibrium concurrent forces", status: "live", icon: "⚖️" , url: "projects/force-equilibrium.html" },

  // CONSERVATION (8)
  { id: "work-energy", title: "Work–Energy Theorem", desc: "Force decomposition, work along displacement, final speed from work–energy and a live ΔK−W residual check.", category: "conservation", tags: "work–energy theorem", status: "live", url: "projects/work-energy.html", icon: "🔧" },
  { id: "potential-energy", title: "Gravitational PE & Springs", desc: "Compare gravitational potential energy at a chosen reference level with elastic spring energy and the combined conservative potential.", category: "conservation", tags: "potential energy gravity spring", status: "live", icon: "🏔️" , url: "projects/potential-energy.html" },
  { id: "momentum-1d", title: "1D Collisions", desc: "Predict post-collision velocities from coefficient of restitution and audit total momentum, centre-of-mass speed and kinetic-energy loss.", category: "conservation", tags: "collision momentum elastic inelastic", status: "live", icon: "💥" , url: "projects/momentum.html" },
  { id: "momentum-2d", title: "2D Collisions", desc: "Smooth oblique two-body collision with vector impulse, restitution, final velocity components and kinetic-energy loss.", category: "conservation", tags: "2d collision momentum vectors", status: "live", icon: "🎯" , url: "projects/momentum-2d.html" },
  { id: "impulse", title: "Impulse & Momentum", desc: "Compare constant, triangular and ramped force-time pulses using their exact area, impulse and resulting velocity change.", category: "conservation", tags: "impulse momentum force time", status: "live", icon: "👊" , url: "projects/impulse.html" },
  { id: "power", title: "Power & Efficiency", desc: "Compare useful output power with required input power, losses and energy transferred over an operating interval.", category: "conservation", tags: "power efficiency work rate", status: "live", icon: "🔋" , url: "projects/power.html" },
  { id: "energy-conservation", title: "Mechanical Energy Conservation", desc: "Scrub the fall progress and track gravitational PE, kinetic energy, speed and the constant total mechanical energy.", category: "conservation", tags: "mechanical energy conservation", status: "live", icon: "♻️" , url: "projects/energy-conservation.html" },
  { id: "rocket-momentum", title: "Variable Mass Systems", desc: "Variable-mass rocket model with mass flow, thrust, changing acceleration, remaining mass and Tsiolkovsky velocity gain.", category: "conservation", tags: "rocket variable mass thrust", status: "live", icon: "🚀" , url: "projects/rocket-momentum.html" },

  // WAVES (selected core 20 for now)
  { id: "shm-basic", title: "Simple Harmonic Motion", desc: "Explore mass-spring phase space with displacement, velocity, acceleration and the instantaneous exchange of KE and spring PE.", category: "waves", tags: "shm simple harmonic motion spring", status: "live", icon: "〰️" , url: "projects/shm.html" },
  { id: "pendulum", title: "Simple Pendulum", desc: "Compare the small-angle pendulum period with the finite-amplitude elliptic-integral correction.", category: "waves", tags: "pendulum period length gravity", status: "live", icon: "🕰️" , url: "projects/pendulum.html" },
  { id: "pendulum-3d", title: "3D Simple Pendulum", desc: "3D pendulum scene with finite-angle period correction, release height and peak angular/bob speed diagnostics.", category: "waves", tags: "3d pendulum metallic bob angle period oscillation", status: "live", icon: "🪀", url: "projects/3d-pendulum.html" },
  { id: "wave-on-string", title: "Wave on a String", desc: "String-wave speed, wavelength, angular frequency, mechanical impedance and average energy-power flow.", category: "waves", tags: "wave string transverse speed", status: "live", icon: "🎸" , url: "projects/wave-on-string.html" },
  { id: "superposition", title: "Wave Superposition", desc: "Phasor resultant amplitude, constructive/destructive limits and a live interference-amplitude map versus phase.", category: "waves", tags: "superposition interference phase", status: "live", icon: "🌊" , url: "projects/superposition.html" },
  { id: "standing-waves", title: "Standing Waves", desc: "Fixed-string normal modes with adjustable linear density, harmonic frequency, node count and antinode spacing.", category: "waves", tags: "standing wave nodes harmonics", status: "live", icon: "🎻" , url: "projects/standing-waves.html" },
  { id: "beats", title: "Beats Phenomenon", desc: "Beat frequency, beat period, carrier frequency and beat-envelope count over a selected observation window.", category: "waves", tags: "beats frequency difference", status: "live", icon: "🎵" , url: "projects/beats.html" },
  { id: "doppler", title: "Doppler Effect", desc: "Explicit approach/recede direction modes with signed source and observer velocities and observed-frequency shift.", category: "waves", tags: "doppler effect", status: "live", url: "projects/doppler.html", icon: "📡" },
  { id: "sound-waves", title: "Sound Wave Properties", desc: "Sound wavelength, period, angular frequency, pressure-amplitude intensity ratio and relative decibel level.", category: "waves", tags: "sound speed intensity", status: "live", icon: "🔊" , url: "projects/sound-waves.html" },
  { id: "resonance", title: "Resonance & Forced Oscillations", desc: "Damped forced-oscillator magnification curve with damping ratio, finite resonance peak and damped peak frequency.", category: "waves", tags: "resonance forced oscillation damping", status: "live", icon: "📡" , url: "projects/resonance.html" },
  { id: "organ-pipe", title: "Organ Pipes & Air Columns", desc: "Open/closed air-column harmonics with radius-dependent end correction and corrected effective length.", category: "waves", tags: "organ pipe harmonics closed open", status: "live", icon: "🎹" , url: "projects/organ-pipe.html" },
  { id: "string-harmonics", title: "String Harmonics", desc: "Adjustable string linear density with wave speed, fundamental/selected harmonic frequency and mode shape.", category: "waves", tags: "string harmonics overtones", status: "live", icon: "🪕" , url: "projects/string-harmonics.html" },
  { id: "wave-equation", title: "Wave Equation Explorer", desc: "y = A sin(ωt − kx) interactive plot.", category: "waves", tags: "wave equation sine progressive", status: "live", icon: "📐" , url: "projects/wave-equation.html" },
  { id: "shm-energy", title: "Energy in SHM", desc: "KE and PE exchange in simple harmonic motion.", category: "waves", tags: "shm energy kinetic potential", status: "live", icon: "⚡" , url: "projects/shm-energy.html" },
  { id: "damped-shm", title: "Damped Oscillations", desc: "Under, critical and over damping comparison.", category: "waves", tags: "damped oscillation under critical", status: "live", icon: "📉" , url: "projects/damped-shm.html" },
  { id: "forced-osc", title: "Forced Oscillations", desc: "Driving frequency vs amplitude resonance curve.", category: "waves", tags: "forced oscillation resonance curve", status: "live", icon: "📊" , url: "projects/forced-osc.html" },
  { id: "interference-path", title: "Path Difference Lab", desc: "Constructive/destructive conditions with path difference.", category: "waves", tags: "path difference constructive destructive", status: "live", icon: "📏" , url: "projects/interference-path.html" },
  { id: "sound-resonance", title: "Resonance Tube", desc: "End correction and speed of sound measurement.", category: "waves", tags: "resonance tube end correction", status: "live", icon: "🧪" , url: "projects/sound-resonance.html" },
  { id: "progressive-wave", title: "Progressive Wave Properties", desc: "Amplitude, wavelength, frequency and phase.", category: "waves", tags: "progressive wave properties", status: "live", icon: "🌊" , url: "projects/progressive-wave.html" },
  { id: "echo", title: "Echo & Reverberation", desc: "Time delay and distance calculation with sound.", category: "waves", tags: "echo reverberation distance", status: "live", icon: "📢" , url: "projects/echo.html" },
  { id: "wave-quiz", title: "Waves Concept Quiz", desc: "Quick MCQs on wave properties and formulas.", category: "waves", tags: "quiz waves mcq practice", status: "live", icon: "❓" , url: "projects/wave-quiz.html" },

  // OPTICS (15)
  { id: "plane-mirror", title: "Plane Mirror", desc: "Image formation, ray diagrams and properties.", category: "optics", tags: "plane mirror image ray", status: "live", icon: "🪞" , url: "projects/plane-mirror.html" },
  { id: "spherical-mirrors", title: "Spherical Mirrors", desc: "Concave & convex mirrors — ray diagrams and formula.", category: "optics", tags: "concave convex mirror formula", status: "live", icon: "🔮" , url: "projects/spherical-mirrors.html" },
  { id: "mirror-formula", title: "Mirror Formula Calculator", desc: "1/v + 1/u = 1/f with sign convention helper.", category: "optics", tags: "mirror formula sign convention", status: "live", icon: "🧮" , url: "projects/mirror-formula.html" },
  { id: "refraction-plane", title: "Refraction at Plane Surface", desc: "Snell's law and apparent depth.", category: "optics", tags: "refraction snell apparent depth", status: "live", icon: "💧" , url: "projects/refraction-plane.html" },
  { id: "lenses", title: "Thin Lenses", desc: "Convex and concave lens ray diagrams.", category: "optics", tags: "lens convex concave ray", status: "live", icon: "🔍" , url: "projects/lenses.html" },
  { id: "lens-formula", title: "Lens Formula Lab", desc: "1/v − 1/u = 1/f interactive with magnification.", category: "optics", tags: "lens formula magnification", status: "live", icon: "📐" , url: "projects/lens-formula.html" },
  { id: "prism", title: "Prism & Deviation", desc: "Minimum deviation, refractive index and spectrum.", category: "optics", tags: "prism deviation refractive index", status: "live", icon: "🔺" , url: "projects/prism.html" },
  { id: "total-internal", title: "Total Internal Reflection", desc: "Critical angle and applications (optical fibre).", category: "optics", tags: "tir critical angle optical fibre", status: "live", icon: "💎" , url: "projects/total-internal.html" },
  { id: "dispersion", title: "Dispersion of Light", desc: "Prism spectrum and dispersive power.", category: "optics", tags: "dispersion spectrum prism", status: "live", icon: "🌈" , url: "projects/dispersion.html" },
  { id: "optical-instruments", title: "Microscope & Telescope", desc: "Simple ray diagrams and magnifying power.", category: "optics", tags: "microscope telescope magnification", status: "live", icon: "🔭" , url: "projects/optical-instruments.html" },
  { id: "interference-young", title: "Young's Double Slit", desc: "Fringe width, path difference and intensity.", category: "optics", tags: "ydse fringe interference", status: "live", icon: "🔬" , url: "projects/interference-young.html" },
  { id: "diffraction", title: "Single Slit Diffraction", desc: "Central maxima and secondary minima pattern.", category: "optics", tags: "diffraction single slit", status: "live", icon: "✨" , url: "projects/diffraction.html" },
  { id: "polarization-optics", title: "Polarization of Light", desc: "Malus law and polarizer-analyzer setup.", category: "optics", tags: "polarization malus law", status: "live", icon: "🕶️" , url: "projects/polarization-optics.html" },
  { id: "lens-maker", title: "Lens Maker's Formula", desc: "Relation between R1, R2, μ and f.", category: "optics", tags: "lens maker formula radii", status: "live", icon: "🛠️" , url: "projects/lens-maker.html" },
  { id: "optics-quiz", title: "Optics Concept Quiz", desc: "MCQs on mirrors, lenses and interference.", category: "optics", tags: "quiz optics mcq", status: "live", icon: "❓" , url: "projects/optics-quiz.html" },

  // E&M (10)
  { id: "coulomb", title: "Coulomb's Law", desc: "Force between point charges with vector direction.", category: "em", tags: "coulomb force charge", status: "live", icon: "⚡" , url: "projects/coulomb.html" },
  { id: "electric-field", title: "Electric Field Lines", desc: "Field due to point charge, dipole and continuous distribution.", category: "em", tags: "electric field lines dipole", status: "live", icon: "🌐" , url: "projects/electric-field.html" },
  { id: "potential", title: "Electric Potential", desc: "Potential due to point charge and equipotential surfaces.", category: "em", tags: "electric potential equipotential", status: "live", icon: "🔋" , url: "projects/potential.html" },
  { id: "capacitors", title: "Capacitors & Combination", desc: "Series, parallel and energy stored in capacitor.", category: "em", tags: "capacitor series parallel energy", status: "live", icon: "💿" , url: "projects/capacitors.html" },
  { id: "current-electricity", title: "Ohm's Law & Resistance", desc: "V-I characteristics and resistivity.", category: "em", tags: "ohm law resistance resistivity", status: "live", icon: "🔌" , url: "projects/current-electricity.html" },
  { id: "kirchhoff", title: "Kirchhoff's Laws", desc: "Loop and junction rules for complex circuits.", category: "em", tags: "kirchhoff loop junction", status: "live", icon: "🔄" , url: "projects/kirchhoff.html" },
  { id: "magnetic-field", title: "Magnetic Field due to Current", desc: "Straight wire, loop and solenoid field patterns.", category: "em", tags: "magnetic field biot savart", status: "live", icon: "🧲" , url: "projects/magnetic-field.html" },
  { id: "lorentz", title: "Magnetic Force on Charge", desc: "F = q v B perpendicular case", category: "em", tags: "magnetic force on charge", status: "live", url: "projects/lorentz.html", icon: "🧲" },
  { id: "emi", title: "Electromagnetic Induction", desc: "Faraday's law, Lenz's law and induced emf.", category: "em", tags: "faraday lenz induction emf", status: "live", icon: "🌀" , url: "projects/emi.html" },
  { id: "em-quiz", title: "E&M Concept Quiz", desc: "Practice questions on electrostatics and magnetism.", category: "em", tags: "quiz electricity magnetism", status: "live", icon: "❓" , url: "projects/em-quiz.html" },

  // ROTATION (8)
  { id: "torque", title: "Torque & Moment of Force", desc: "τ = r × F visualizer with direction.", category: "rotation", tags: "torque moment force", status: "live", icon: "🔧" , url: "projects/torque.html" },
  { id: "moment-of-inertia", title: "Moment of Inertia", desc: "MI of common shapes and parallel axis theorem.", category: "rotation", tags: "moment of inertia parallel axis", status: "live", icon: "⚙️" , url: "projects/moment-of-inertia.html" },
  { id: "angular-momentum", title: "Angular Momentum", desc: "L = Iω and conservation examples.", category: "rotation", tags: "angular momentum conservation", status: "live", icon: "🌀" , url: "projects/angular-momentum.html" },
  { id: "rolling", title: "Rolling Motion", desc: "Pure rolling, v = ωr and energy distribution.", category: "rotation", tags: "rolling pure rolling energy", status: "live", icon: "🛞" , url: "projects/rolling.html" },
  { id: "rotational-ke", title: "Rotational Kinetic Energy", desc: "½Iω² and comparison with translational KE.", category: "rotation", tags: "rotational kinetic energy", status: "live", icon: "💨" , url: "projects/rotational-ke.html" },
  { id: "centre-of-mass", title: "Centre of Mass", desc: "COM of system of particles and continuous bodies.", category: "rotation", tags: "centre of mass rigid", status: "live", icon: "📍" , url: "projects/centre-of-mass.html" },
  { id: "angular-accel", title: "Angular Acceleration", desc: "τ = Iα relation interactive.", category: "rotation", tags: "angular acceleration torque", status: "live", icon: "🔄" , url: "projects/angular-accel.html" },
  { id: "rotation-quiz", title: "Rotation Concept Quiz", desc: "MCQs on torque, MI and rolling.", category: "rotation", tags: "quiz rotation mcq", status: "live", icon: "❓" , url: "projects/rotation-quiz.html" },

  // FLUIDS (6)
  { id: "pressure", title: "Fluid Pressure", desc: "P = ρgh and variation with depth.", category: "fluids", tags: "pressure depth fluid", status: "live", icon: "🌊" , url: "projects/pressure.html" },
  { id: "buoyancy", title: "Buoyancy & Archimedes", desc: "Upthrust, apparent weight and floating condition.", category: "fluids", tags: "buoyancy archimedes floating", status: "live", icon: "🚢" , url: "projects/buoyancy.html" },
  {
    id: "floating-ice-buoyancy",
    title: "Floating Ice & Rope Length Lab",
    desc: "Explore floating ice, submerged depth, exposed thickness, rope length and Archimedes' principle with interactive controls.",
    category: "fluids",
    tags: "floating ice buoyancy rope length submerged depth density archimedes jee",
    status: "live",
    url: "projects/floating-ice-buoyancy.html",
    icon: "🧊"
  },
  { id: "continuity", title: "Equation of Continuity", desc: "A₁v₁ = A₂v₂ for incompressible fluid.", category: "fluids", tags: "continuity equation flow", status: "live", icon: "🚰" , url: "projects/continuity.html" },
  { id: "bernoulli", title: "Bernoulli's Principle", desc: "Pressure, speed and height relation with examples.", category: "fluids", tags: "bernoulli pressure speed", status: "live", icon: "✈️" , url: "projects/bernoulli.html" },
  { id: "viscosity", title: "Viscosity & Stokes' Law", desc: "Terminal velocity and viscous force.", category: "fluids", tags: "viscosity stokes terminal velocity", status: "live", icon: "🍯" , url: "projects/viscosity.html" },

  // MODERN (2)
  { id: "photoelectric", title: "Photoelectric Effect", desc: "Einstein equation, threshold frequency, stopping potential and intensity effects.", category: "modern", tags: "photoelectric einstein quantum", status: "live", url: "projects/photoelectric.html", icon: "💡" },
  { id: "atomic-models", title: "Bohr Atomic Model", desc: "Hydrogen energy levels, electron transitions and spectral lines.", category: "modern", tags: "bohr atom spectrum energy levels", status: "live", url: "projects/bohr-model.html", icon: "⚛️" },
{ id: "debroglie", title: "de Broglie Wavelength", desc: "Matter waves: λ = h/p. Explore wave nature of particles.", category: "modern", tags: "de broglie wavelength dual nature", status: "live", url: "projects/debroglie.html", icon: "🌊" },
  { id: "radioactivity", title: "Radioactivity & Half-life", desc: "Exponential decay, half-life, activity and decay constant.", category: "modern", tags: "radioactivity half-life nuclear decay", status: "live", url: "projects/radioactivity.html", icon: "☢️" },

  // TOOLS (4)
  { id: "graphing-tool", title: "Graphing Calculator", desc: "Plot functions and experimental data points.", category: "tools", tags: "graph plot function data", status: "live", icon: "📊" , url: "projects/graphing-tool.html" },
  { id: "vector-draw", title: "Vector Diagram Tool", desc: "Draw and resolve vectors interactively.", category: "tools", tags: "vector diagram draw resolve", status: "live", url: "projects/vector-draw.html", icon: "✏️" },
  { id: "ray-draw", title: "Optical Ray Drawer", desc: "Sketch ray diagrams for mirrors and lenses.", category: "tools", tags: "ray diagram drawer optics", status: "live", url: "projects/ray-draw.html", icon: "🖊️" },
  { id: "unit-converter", title: "Physics Unit Converter", desc: "Common physics units conversion helper.", category: "tools", tags: "unit converter physics", status: "live", url: "projects/unit-converter.html", icon: "🔄" },

  // MECHANICS SANDBOX
  { id: "interactive-physics-sandbox", title: "Interactive Physics Sandbox", desc: "Drag, drop, and experiment with real-time Matter.js physics. Change gravity and play with balls and boxes!", category: "mechanics", tags: "sandbox, matter.js, gravity, drag, interactive", status: "live", url: "projects/sandbox-matter.html", icon: "🧪" },

  // FUN (8)
  { id: "solar-system", title: "Simple Solar System", desc: "Orbital motion visualization (lightweight).", category: "fun", tags: "solar system orbit planets", status: "live", url: "projects/solar-system.html", icon: "🪐" },
  { id: "pendulum-wave", title: "Pendulum Wave", desc: "Multiple pendulums creating wave pattern.", category: "fun", tags: "pendulum wave pattern", status: "live", icon: "🌊" , url: "projects/pendulum.html" },
  { id: "double-pendulum", title: "Double Pendulum Chaos", desc: "Sensitive dependence on initial conditions.", category: "fun", tags: "double pendulum chaos", status: "live", url: "projects/double-pendulum.html", icon: "🦋" },
  { id: "bouncing-ball", title: "Bouncing Ball Energy Loss", desc: "Coefficient of restitution visualization.", category: "fun", tags: "bouncing ball restitution", status: "live", url: "projects/bouncing-ball.html", icon: "⚽" },
  { id: "gravity-sandbox", title: "Gravity Sandbox", desc: "Place masses and watch gravitational attraction.", category: "fun", tags: "gravity sandbox nbody", status: "live", url: "projects/gravity-sandbox.html", icon: "🌌" },
  { id: "collision-gallery", title: "Collision Gallery", desc: "Fun elastic/inelastic collision demos.", category: "fun", tags: "collision gallery fun", status: "live", url: "projects/collision-gallery.html", icon: "🎱" },
  { id: "light-spectrum", title: "Visible Spectrum", desc: "Wavelength to colour interactive map.", category: "fun", tags: "spectrum wavelength colour", status: "live", url: "projects/light-spectrum.html", icon: "🌈" },
  { id: "physics-puzzles", title: "Physics Puzzles", desc: "Small interactive physics challenges.", category: "fun", tags: "puzzles challenges physics", status: "live", url: "projects/physics-puzzles.html", icon: "🧩" },
  { id: "magnetic-force", title: "Magnetic Force on a Wire", desc: "F = ILB sinθ on a current-carrying wire with right-hand rule intuition.", category: "em", tags: "magnetic force current wire lorentz", status: "live", url: "projects/magnetic-force.html", icon: "🧲" },
  { id: "rc-charging", title: "RC Charging Circuit", desc: "Capacitor charging through a resistor — time constant τ = RC, Vc and current curves.", category: "em", tags: "rc circuit charging time constant capacitor", status: "live", url: "projects/rc-charging.html", icon: "⏱️" },
  { id: "newtons-law-live", title: "Newton's Second Law", desc: "F = ma interactive", category: "forces", tags: "newtons-law", status: "live", url: "projects/newtons-law.html", icon: "⚖️" },
  { id: "friction-live", title: "Friction Lab", desc: "Static vs kinetic friction", category: "forces", tags: "friction", status: "live", url: "projects/friction.html", icon: "🧱" },
  { id: "momentum-live", title: "Conservation of Momentum", desc: "1D collisions", category: "conservation", tags: "momentum", status: "live", url: "projects/momentum.html", icon: "💥" },
  { id: "shm-live", title: "Simple Harmonic Motion", desc: "Spring-mass SHM", category: "waves", tags: "shm", status: "live", url: "projects/shm.html", icon: "🌊" },
  { id: "snell-live", title: "Snell's Law", desc: "Refraction and TIR", category: "optics", tags: "snell", status: "live", url: "projects/snell.html", icon: "🔎" },
  { id: "ohm-live", title: "Ohm's Law Lab", desc: "V = IR explorer", category: "em", tags: "ohm", status: "live", url: "projects/ohm.html", icon: "⚡" },
  { id: "circular-motion-live", title: "Uniform Circular Motion", desc: "Centripetal acceleration", category: "kinematics", tags: "circular-motion", status: "live", url: "projects/circular-motion.html", icon: "🔄" },
  { id: "capacitor-live", title: "RC Charging Curve", desc: "Capacitor charge vs time", category: "em", tags: "capacitor", status: "live", url: "projects/capacitor.html", icon: "🔋" },
  { id: "lens-live", title: "Thin Lens Equation", desc: "Lens formula", category: "optics", tags: "lens", status: "live", url: "projects/lens.html", icon: "🔦" },

  // PHYSICAL CHEMISTRY
  { id: "chem-physical-mole-concept", title: "Mole Concept", desc: "Balance custom chemical equations, explore stoichiometric mole ratios, identify limiting and excess reagents, and visualize product formation.", category: "chem-physical", tags: "mole concept stoichiometry equation balancing limiting reagent excess reagent product yield jee chemistry", status: "live", url: "simulations/chemistry/physical/mole-concept/index.html", icon: "⚗️" },
  { id: "chem-physical-states", title: "States of Matter", desc: "Study gas laws, kinetic theory, molecular speeds and real-gas behaviour.", category: "chem-physical", tags: "states of matter gases gas laws kinetic theory real gas", status: "coming-soon", url: "#", icon: "🌫️" },
  { id: "chem-physical-thermodynamics", title: "Thermodynamics", desc: "Visualize the first law, internal energy, enthalpy, entropy and Gibbs energy.", category: "chem-physical", tags: "thermodynamics first law enthalpy entropy gibbs energy", status: "coming-soon", url: "#", icon: "🌡️" },
  { id: "chem-physical-equilibrium", title: "Chemical Equilibrium", desc: "Explore dynamic equilibrium, reaction quotient, equilibrium constant and Le Chatelier's principle with live concentration graphs.", category: "chem-physical", tags: "chemical equilibrium kc reaction quotient le chatelier reversible reaction concentration equilibrium constant", status: "live", url: "simulations/chemistry/physical/chemical-equilibrium/index.html", icon: "⚗️" },
  { id: "chem-physical-ionic-equilibrium", title: "Ionic Equilibrium", desc: "Practice pH, buffers, salt hydrolysis, solubility product and common-ion effect.", category: "chem-physical", tags: "ionic equilibrium ph buffer hydrolysis solubility product common ion", status: "coming-soon", url: "#", icon: "🧪" },
  { id: "chem-physical-solutions", title: "Solutions", desc: "Work with concentration terms, Raoult's law and colligative properties.", category: "chem-physical", tags: "solutions concentration molarity molality raoults law colligative properties", status: "coming-soon", url: "#", icon: "💧" },
  { id: "chem-physical-redox", title: "Redox Reactions", desc: "Learn oxidation number, redox balancing and equivalent concepts.", category: "chem-physical", tags: "redox oxidation reduction oxidation number balancing equivalent", status: "coming-soon", url: "#", icon: "🔋" },
  { id: "chem-physical-electrochemistry", title: "Electrochemistry", desc: "Explore galvanic cells, electrode potential, Nernst equation, EMF and electrolysis.", category: "chem-physical", tags: "electrochemistry galvanic cell electrode potential nernst emf electrolysis", status: "coming-soon", url: "#", icon: "⚡" },
  { id: "chem-physical-kinetics", title: "Chemical Kinetics", desc: "Explore first- and second-order rate laws, concentration-time graphs, temperature-dependent rate constants, half-life and collision theory.", category: "chem-physical", tags: "chemical kinetics rate law first order second order integrated rate arrhenius collision theory activation energy half life", status: "live", url: "simulations/chemistry/physical/chemical-kinetics/index.html", icon: "⚗️" },

  // INORGANIC CHEMISTRY
  { id: "chem-inorganic-rutherford-gold-foil", title: "Rutherford Gold Foil Experiment", desc: "Explore Rutherford alpha-particle scattering in an interactive 3D experiment. Adjust gold foil thickness, count scattering events and compare observations with theory.", category: "chem-inorganic", tags: "rutherford gold foil alpha particle scattering nuclear atom geiger marsden modern physics chemistry", status: "live", url: "projects/rutherford-gold-foil.html", icon: "⚛️" },
  { id: "chem-inorganic-periodic", title: "VSH Elemental Observatory", desc: "Explore the 118-element long-form periodic table with family and block filters, element inspector, CIAAW 2024 abridged atomic weights and NUBASE 2026 isotope mass references. More scientific trend and 3D modules are released in phases.", category: "chem-inorganic", tags: "periodic table elements 118 atomic number group period s block p block d block f block lanthanoids actinoids element inspector CIAAW atomic weight NUBASE chemistry periodic properties", status: "live", url: "simulations/chemistry/periodic-table/index.html", icon: "🧩" },
  { id: "chem-inorganic-bonding", title: "Chemical Bonding", desc: "Explore ionic and covalent bonding, VSEPR shapes, hybridisation and molecular orbital theory.", category: "chem-inorganic", tags: "chemical bonding ionic covalent vsepr hybridisation molecular orbital theory", status: "coming-soon", url: "#", icon: "🔗" },
  { id: "chem-inorganic-hydrogen", title: "Hydrogen", desc: "Study hydrogen isotopes, hydrides, water and hydrogen peroxide.", category: "chem-inorganic", tags: "hydrogen isotopes hydrides water hydrogen peroxide", status: "coming-soon", url: "#", icon: "💧" },
  { id: "chem-inorganic-s-block", title: "s-Block Elements", desc: "Review alkali and alkaline earth metals, their properties and important compounds.", category: "chem-inorganic", tags: "s block alkali metals alkaline earth metals compounds", status: "coming-soon", url: "#", icon: "🧱" },
  { id: "chem-inorganic-p-block", title: "p-Block Elements", desc: "Explore the chemistry and trends of groups 13 to 18 and their compounds.", category: "chem-inorganic", tags: "p block groups 13 14 15 16 17 18 inorganic compounds", status: "coming-soon", url: "#", icon: "🧬" },
  { id: "chem-inorganic-df-block", title: "d- and f-Block Elements", desc: "Study transition elements, lanthanoids, actinoids and their characteristic properties.", category: "chem-inorganic", tags: "d block f block transition elements lanthanoids actinoids", status: "coming-soon", url: "#", icon: "⚛️" },
  { id: "chem-inorganic-coordination", title: "Coordination Compounds", desc: "Practice nomenclature, isomerism, bonding, crystal field theory and magnetic behaviour.", category: "chem-inorganic", tags: "coordination compounds nomenclature isomerism crystal field theory magnetic", status: "coming-soon", url: "#", icon: "🧲" },
  { id: "chem-inorganic-metallurgy", title: "Metallurgy", desc: "Explore ore concentration, extraction principles and refining of metals.", category: "chem-inorganic", tags: "metallurgy ores concentration extraction refining metals", status: "coming-soon", url: "#", icon: "🔥" },

  // LAB & PRACTICAL CHEMISTRY
  { id: "chem-practical-volumetric", title: "Volumetric Analysis", desc: "Practice titration setup, endpoint detection and concentration calculations.", category: "chem-practical", tags: "volumetric analysis titration endpoint concentration practical chemistry", status: "coming-soon", url: "#", icon: "🧪" },
  { id: "chem-practical-salt-analysis", title: "Salt Analysis", desc: "Follow systematic qualitative analysis to identify common cations and anions.", category: "chem-practical", tags: "salt analysis qualitative analysis cation anion practical chemistry", status: "coming-soon", url: "#", icon: "🧂" },
  { id: "chem-practical-radicals", title: "Radical Tests", desc: "Review confirmatory tests and observations for acidic and basic radicals.", category: "chem-practical", tags: "radical tests acidic radicals basic radicals confirmatory tests", status: "coming-soon", url: "#", icon: "🔬" },
  { id: "chem-practical-indicators", title: "pH & Indicators", desc: "Explore pH measurement, indicator colour ranges and acid-base endpoints.", category: "chem-practical", tags: "ph indicators acid base indicator colour range endpoint", status: "coming-soon", url: "#", icon: "🧫" },
  { id: "chem-practical-separation", title: "Chromatography", desc: "Understand chromatographic separation, stationary and mobile phases, and Rf values.", category: "chem-practical", tags: "chromatography separation stationary phase mobile phase rf value practical", status: "coming-soon", url: "#", icon: "🌈" },

  // ORGANIC CHEMISTRY MVP (GOC)
  { id: "organic-home", title: "Organic Chemistry Lab (MVP)", desc: "Mini GOC pack — inductive effect, resonance, hyperconjugation, acidity, carbocation stability.", category: "chem-organic", tags: "organic chemistry GOC jee", status: "live", url: "projects/organic-home.html", icon: "🧪" },
  { id: "organic-inductive", title: "Inductive Effect", desc: "+I / −I groups and distance dependence on a carbon chain (teaching model).", category: "chem-organic", tags: "inductive effect GOC electronic", status: "live", url: "projects/organic-inductive.html", icon: "⬇️" },
  { id: "organic-resonance", title: "Resonance & Electron Flow", desc: "Valid resonance forms and electron-pair movement (carboxylate-like schematic).", category: "chem-organic", tags: "resonance electron flow GOC", status: "live", url: "projects/organic-resonance.html", icon: "🔁" },
  { id: "organic-hyperconjugation", title: "Hyperconjugation", desc: "α-H count model for carbocation stabilization trends.", category: "chem-organic", tags: "hyperconjugation carbocation GOC", status: "live", url: "projects/organic-hyperconjugation.html", icon: "🔗" },
  { id: "organic-acidity", title: "Acidity Comparison", desc: "Approximate pKa trends — carboxylic acids, phenol, alcohols.", category: "chem-organic", tags: "acidity pKa phenol carboxylic GOC", status: "live", url: "projects/organic-acidity.html", icon: "🧫" },
  { id: "organic-carbocation", title: "Carbocation Stability", desc: "1° / 2° / 3° / allylic / benzylic stability teaching order.", category: "chem-organic", tags: "carbocation stability intermediate GOC", status: "live", url: "projects/organic-carbocation.html", icon: "➕" },
];

const CATEGORIES = [
  { id: "all", label: "All" },
  // Physics
  { id: "kinematics", label: "Kinematics" },
  { id: "mechanics", label: "Mechanics" },
  { id: "forces", label: "Forces" },
  { id: "conservation", label: "Energy & Momentum" },
  { id: "waves", label: "Waves" },
  { id: "optics", label: "Optics" },
  { id: "em", label: "E & M" },
  { id: "rotation", label: "Rotation" },
  { id: "fluids", label: "Fluids" },
  { id: "modern", label: "Modern" },
  // Chemistry
  { id: "chem-physical", label: "Physical Chemistry" },
  { id: "chem-inorganic", label: "Inorganic Chemistry" },
  { id: "chem-organic", label: "Organic Chemistry" },
  { id: "chem-practical", label: "Lab & Practical" },
  // Other sections
  { id: "math", label: "Math" },
  { id: "tools", label: "Tools" },
  { id: "fun", label: "Fun" }
];


// Explicit browser exports for modules/controllers that consume catalog data
// through window.CATALOG while preserving the existing classic-script bindings.
if (typeof window !== "undefined") {
  window.CATALOG = CATALOG;
  window.CATEGORIES = CATEGORIES;
}
