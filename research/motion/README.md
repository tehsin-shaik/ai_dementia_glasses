# Motion classifier

Trains the activity model used by the phone app's Safe screen and writes the evaluation in `docs/EVALUATION.md`.

```bash
pip install -r requirements.txt
mkdir -p ~/datasets && cd ~/datasets
curl -L -o motionsense.zip https://github.com/mmalekzadeh/motion-sense/archive/refs/heads/master.zip && unzip -q motionsense.zip -d motionsense
(cd motionsense/motion-sense-master/data && unzip -q A_DeviceMotion_data.zip)
curl -L -o ucihar.zip "https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip" && unzip -q ucihar.zip -d ucihar
(cd ucihar && unzip -q "UCI HAR Dataset.zip")
cd - && python train.py
```

Set `MOTION_DATA_ROOT` to use another folder. Outputs: `results/metrics.json`, confusion-matrix PNGs, `results/parity_fixture.json`, and `apps/mobile/src/lib/motionModel.json` (the weights the phone runs).

Files: `features.py` (window features, mirrored in `apps/mobile/src/lib/motionModel.ts`), `datasets.py` (loaders and the four-class mapping), `train.py` (subject-wise and cross-dataset experiments, export).

Licences: MotionSense is released under the terms in its repository (research use); UCI HAR under CC BY 4.0. Datasets are not committed to this repository.
