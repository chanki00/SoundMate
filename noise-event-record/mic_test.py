import sounddevice as sd, numpy as np

sd.default.samplerate = 16000
sd.default.channels = 1

idx = None
for i, d in enumerate(sd.query_devices()):
    if d['max_input_channels'] > 0:
        idx = i
        break

print("try idx=", idx, sd.query_devices()[idx]['name'])
sd.default.device = (idx, None)

print("recording 1s...")
data = sd.rec(int(16000 * 1), dtype='float32')
sd.wait()
print("rms=", float(np.sqrt((data ** 2).mean() + 1e-12)))
