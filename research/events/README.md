# Activity event scorer

Trains the learned activity scorer behind `apps/api/app/event_service.py` (`activity_events`) on the Breakfast Actions labels and compares it with the cue-word rules; results are summarised in `docs/EVALUATION.md`.

Data: the `groundTruth/`, `splits/` and `mapping.txt` text files of Breakfast Actions (Kuehne, Arslan and Serre, CVPR 2014; research use), as redistributed with the MS-TCN action-segmentation release. No video is needed. Point `BREAKFAST_ROOT` at the folder (default `~/datasets/breakfast`).

```bash
pip install -r requirements.txt
python train.py --export
```
