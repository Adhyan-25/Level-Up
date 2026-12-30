# FORMA C1
The two stores share brief.txt. The plain page is the first standalone answer, unchanged. The design direction, work rules and modeling sources describe the assisted workflow. The preview images are full-page Chrome captures at 1280 pixels wide resized to 700 pixels and encoded as WebP.

The checked-in site builds offline. The following steps are only for regenerating the 3D viewer.

Use Blender 4.5.3 in a new, disposable scene for each script. These scripts delete the contents of the active scene. Replace OUTDIR with the absolute output folder using forward slashes. Run scene.py for the main camera and three color renders, close.py for the gallery and model.py for forma.glb. The original build used MCP for Blender 2.7.1 with its bundled add-on, safe mode and an in-process headless connection. Convert the six PNGs to WebP at quality 92 in public/forma/everything.

With forma.glb in this directory, run the following commands here.

    python compress.py
    npm ci --ignore-scripts
    npx --no-install esbuild viewer.js --bundle --minify --outfile=../../public/forma/everything/viewer.js

The viewer downloads only when opened. The storefront and gallery remain usable without WebGL.
