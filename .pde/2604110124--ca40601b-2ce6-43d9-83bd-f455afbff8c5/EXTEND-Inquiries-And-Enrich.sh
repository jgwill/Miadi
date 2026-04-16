PDE_UUID="ca40601b-2ce6-43d9-83bd-f455afbff8c5"
echo "-------- Running the PDE decomposition and enrichment for PDE with UUID: $PDE_UUID ---- ----"
echo "-----qmd-inquiry-decompose------"
miaco qmd-inquiry-decompose run --pde $PDE_UUID
echo "------------------------------_"
echo "------pde-to-st---------------"
miaco pde-to-st run --pde  $PDE_UUID

