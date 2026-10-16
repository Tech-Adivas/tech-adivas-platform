# Question review sheet: 2d-3d-design

12 weeks. Mark each question: KEEP / FIX (say what) / REPLACE / COURSE-ONLY (add "scope": "course" in the JSON).

## Weekly plan

- **Week 1: Drawing setup, coordinates and snaps**: Workspace tour, units, drawing limits and a template saved with dated file versions | Absolute, relative and polar coordinates and direct distance entry | Object snaps, ortho and polar tracking for precise points | Line, polyline, circle, arc, rectangle and polygon commands | Sheet sizes, line types, line weights and lettering rules of technical drawing
- **Week 2: Editing geometry, then blocks and layers**: Move, copy, offset, trim, extend, fillet and chamfer | Mirror and array for repeated features | First-angle and third-angle projection, the projection symbol, hidden and centre lines | Making and inserting blocks, and a small block library | Layer naming scheme, colour, line type and line weight
- **Week 3: Layers, text, attributes and dimension styles**: Layer states, freeze and lock, and layer filters | Dynamic blocks and attributes in outline, such as a door with a tag | Text styles, multiline text and annotative scale in outline | Dimension styles: linear, aligned, radius, diameter and angular | Leaders, tolerances and a title block with attributes
- **Week 4: Dimensioning method and the step into 3D**: Order steps to dimension a drawing: overall size, features, then datum and tolerance | How to check a dimensioned drawing: duplicates, closed chains, missing sizes and units | Company standards and checking a drawing against a layer and text standard | 3D workspace, viewpoints, visual styles, orbit and the ViewCube | Orthographic views and why three views describe one solid
- **Week 5: From three views to a solid**: Read orthographic views: matching front, top and side views, hidden lines and projection l | Primitives and profile-based solids with extrude and revolve | Building a solid from three views, one feature at a time | Sweep and loft and when each is the right operation | Saving views and checking the model against the original three views
- **Week 6: Editing solids and surfaces, volume and material**: Link shape to 3D operation: when to extrude, revolve, sweep or loft | Fillet and chamfer edges, shell, press-pull and slicing a section | Mass and volume properties and how to estimate material volume from a model | Surfaces and meshes in outline, and when a surface is better than a solid | Common solid-modelling faults such as open profiles and tiny gaps | Parametric thinking: a constrained sketch and feature history shown in FreeCAD or an equiv
- **Week 7: Boolean operations and model space to paper space**: Predict Boolean operations: union, subtract and intersect and what remains | Model space and paper space, and why we model at 1:1 | Layout viewports: creating, scaling and locking | Freezing layers per viewport to show different content | Named views for plan, front, side and isometric
- **Week 8: UCS, materials, lights and rendering**: Use the UCS: setting it on a face, saving it and returning to World | Drawing and cutting holes on an inclined face with the UCS | Materials, textures and basic lights | Render settings, output size and saving the image | Reading a render for faults such as flat light or wrong scale of texture | Handing a model on: STEP, DXF, STL and PDF exports, and what each one keeps or loses
- **Week 9: Reading renders and choosing a discipline**: Critique a client render: lighting, scale, materials and missing context | Plot styles, page setup and plot to PDF | Printing and checking a scale bar on a PDF | Choosing a discipline track and its drawing conventions | Civil and interior limits: wall thickness, clear opening sizes and circulation space
- **Week 10: Scale, plot scale and layouts from a 3D model**: Understand scale: ratio, drawing units and the viewport scale factor | Produce a scaled layout from a 3D model with plan, elevation and section | Fix a wrong plot scale: finding it in page setup, viewport and plot dialog | Mechanical limits: fits, hole notes, material and finish notes and a parts list | Electrical symbols, legend and circuit labels
- **Week 11: Tolerances, deliverables per trade and the portfolio plan**: Tolerance, rounding and checking dimensions against the design limits | Where national drawing standards are found, and reading the current edition | Choose drawing deliverables per trade: plan, elevation, section, detail and schedule | Scoping the portfolio: a drawing list, file names and a folder plan | Building the 2D set from one source model or drawing
- **Week 12: Pre-issue checks, portfolio and presentation**: Final 3D model, a client render and layouts at stated scales | Pre-issue check: layers, text, dimensions, scales, purge, audit and file size | Title blocks, revision table and sheet index for a PDF set | Responsible AI use: explain commands, do not upload client drawings, verify all output | Presenting a design and recording a revision after comments

## Automatic warnings

- college: only 4 questions (aim for at least 8)
- professional: only 4 questions (aim for at least 8)
- weeks with no question: 2, 12

## Questions

| Id | Level | Week | Course-only | Skill | Question | Correct answer | Your verdict |
|---|---|---|---|---|---|---|---|
| d23-c4 | college | 4 |  | Check a dimensioned drawing | Which problems must be corrected in a dimensioned part drawing? | A dimension that overlaps another dimension and cannot be read / A required hole position that is not dimensioned / The same length dimensio | |
| d23-c1 | college | 7 |  | Predict Boolean operations | Which operation creates a hole, and approximately what volume is removed? (pi = 3.14) | Subtract the cylinder from the box; about 12,560 cubic mm | |
| d23-c2 | college | 8 |  | Use the UCS | You must draw a circle on the sloping face of a wedge. Which step comes first? | Align the UCS with the sloping face, then draw the circle | |
| d23-c3 | college | 10 |  | Produce a scaled layout from a 3D model | Order the steps from a finished model to a plotted sheet. | Open a layout and set the sheet size > Insert the title block > Create viewports with the required views > Set and lock each viewport scale  | |
| d23-p1 | professional | 6 |  | Estimate material volume from a model | What is the brickwork volume to order, ignoring waste? | 1.725 cubic metres | |
| d23-p2 | professional | 9 |  | Critique a client render | Which issues could mislead the client? | The ultra-wide camera makes the space look larger than it is / Materials shown differ from those that will be supplied / Lighting without sh | |
| d23-p3 | professional | 10 |  | Fix a wrong plot scale | A carpenter measures a 2400 mm cupboard as 24 mm on your 1:50 sheet. Which is the most probable fix? | The viewport is at 1:100; set it to 1:50, lock it and replot | |
| d23-p4 | professional | 11 |  | Choose drawing deliverables per trade | Match each trade to the most useful drawing output for it. | Mason = Plan with wall thickness and openings dimensioned; Carpenter = Elevation with shelf heights and sections; Electrician = Plan with fi | |
| d23-s6 | school | 1 |  | Know the origin | On a drawing, the starting corner point with coordinates (0, 0) is called the... | Origin | |
| d23-s8 | school | 3 |  | Why use layers | Why do we put walls, doors and dimensions on separate layers? | So each group can be shown, hidden or changed without touching the others | |
| d23-s4 | school | 4 |  | Order steps to dimension a drawing | Put these steps for making a clear drawing of a notice board in order. | Draw the outline at real size > Put different parts on different layers > Add the length and height dimensions > Add the title and scale > P | |
| d23-s1 | school | 5 |  | Read orthographic views | You look at a house from directly above. Which view of the house are you seeing? | The plan (top view) | |
| d23-s5 | school | 5 |  | Why draw three views | A box is drawn as a front view, a top view and a side view. Why are three views used? | To show the shape from different directions so it can be built | |
| d23-s3 | school | 6 |  | Link shape to 3D operation | Match each everyday object to the way it can be made from a flat shape. | A rectangular box = Pushing a rectangle straight up (extrude); A round flower pot = Spinning a half outline around a line (revolve); A hole  | |
| d23-s7 | school | 7 |  | Match 3D actions to results | Match each 3D action with what happens to the shape. | Extrude = Pulls a flat shape up into a solid; Revolve = Spins a flat shape around an axis; Fillet = Rounds off an edge; Subtract = Cuts one  | |
| d23-s2 | school | 10 |  | Understand scale | A model of a table is made at scale 1:10. The real table is 120 cm long. How long is the model? | 12 cm | |
| d23-s9 | school | 10 |  | Order the steps to share a model as a sheet | Put these steps in order to share a 3D model as a drawing sheet. | Finish and check the 3D model > Create the views on a sheet > Add dimensions and notes > Print or save the sheet as a PDF | |
| d23-s10 | school | 11 |  | Know what a carpenter needs | A drawing is made for a carpenter. Which detail matters most to them? | Clear sizes and units on the drawing | |
