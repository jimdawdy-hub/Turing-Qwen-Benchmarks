# Turing Qwen Benchmarks

[Open the interactive charts](https://jimdawdy-hub.github.io/Turing-Qwen-Benchmarks/) · December 2026

Qwen4 35B-A3B on a Quadro RTX 5000 (16 GB) and RTX 4000 (8 GB). Medians below use a source-code archive with five synthetic inventory records and a 102-token reply. Higher throughput is better. Lower elapsed time is better.

| Quant | Input tokens | Prefill tok/s | Generation tok/s | Seconds | MMLU |
|---|---:|---:|---:|---:|---:|
| GSQ-RCO IQ3_S¹ | 35,380 | 1,762.8 | 112.2 | 21.01 | 233/285 |
| UD-Q4_K_XL | 35,380 | 707.2 | 59.8 | 51.80 | 227/285 |
| UD-Q5_K_XL | 35,380 | 745.7 | 54.9 | 49.36 | 233/285 |
| UD-Q6_K_XL | 35,380 | 704.3 | 49.2 | 52.20 | 234/285 |

¹ The IQ3_S accuracy score comes from the earlier 135,168-token configuration. All four speed rows use 153,600 context. IQ3_S used its native Q4_K draft weights and the three UD quants shared a Q8_0 draft model. Lookup tables also differ, so the comparison cannot isolate the effect of quantization alone.

On the 3,900-token prompt, IQ3_S reached median prefill of 975.8 tok/s, generation of 118.1 tok/s and total time of 4.859 s. Each IQ3_S prompt hash matched the corresponding Q4, Q5 and Q6 prompt. At 153,600 context, 10,136 of 10,240 experts were GPU-resident.

### Earlier IQ3_S reference

The previous five-run series at 135,168 context used a different warmup sequence and prompt prefix. At 35,375 input tokens, median prefill was 1,783.5 tok/s, generation was 118.6 tok/s and total time was 20.787 s. All 10,240 experts fit on the GPUs in those runs. The new matched speed chart excludes this reference.

## Turing setup and custom build

- 64 GiB guest RAM, NVMe, stock NVIDIA 615.78.08, CUDA 13.5.76, SM75. One request slot, layers 28/12, INT8 KV, prefill 4,096, MTP depth 3, minimum draft probability 0.50, 512 MiB reserve. Pipeline windows disabled.
- Custom [Strata engine 0.1.83 base](https://github.com/Niko1221/Strata/commit/4f07a6b1821ddb9f367ed113d68341d7761b1ceb) with the 16 MiB CUDA peer window from [PR #9727](https://github.com/Niko1221/Strata/pull/9727). [Pinned build script, patch and header](https://github.com/jimdawdy-hub/Strata/tree/b8d26632db33d85817ae4781b49f32342bb01133/engine/bench/quadro-p2p). The PR originally targeted 0.1.79. The newer build adjusts one patch context line for an existing include in prefill.cpp. The transfer code is identical. Logs confirmed peer VRAM transfers during prefill and generation. This is layer splitting with direct GPU handoff.
- Tested binary SHA-256 `69521e0d5076b07b9813a1725e4c4c78ac3a469fd3e6a9b72737fd520c57646f`.
- Each quant ran one warmup and three alternating 3,900 and 35,380-token pairs. All measured prompts reused zero tokens and all five records were returned correctly. Times exclude model startup. The first short request for each UD quant encountered more storage reads. Downloads on a separate drive overlapped Q4 and could have affected the OS cache. Three trials give a limited estimate of variation.
- [Turing CSV](turing.csv) includes median, minimum and maximum rates and wall time. Resident counts refer to GPU-resident experts out of 10,240. The rest can be served through host memory or storage.

## Accuracy

The chart and CSV report model file sizes in decimal GB (1 GB = 1,000,000,000 bytes), rounded to two decimals. Qwen4 totals include both original GGUF shards. IQ3_S has a larger lookup table than Q4, so its combined size is larger despite its smaller first shard. Flash Next uses one Basalt file and 27B one GGUF file. These figures exclude extra runtime files and do not measure VRAM use.

[Accuracy CSV](accuracy.csv) uses a fixed sample of the [MMLU test split](https://huggingface.co/datasets/cais/mmlu). Five items per subject, 57 subjects. Using Python random.Random(20261216), sample five rows without replacement per subject in sorted subject order, then shuffle the combined sample. All models received identical questions, four answer-format examples, temperature zero, thinking disabled and a 192-token cap. Accept one A–D letter with optional period or closing parenthesis after whitespace and surrounding asterisk removal. One invalid Qwen4 Q5 reply counted as wrong. This is a balanced subset, not a full MMLU score or a long-context reasoning evaluation.

Qwen3.8 27B UD-Q5_K_M scored 232/285 on Turing with [llama.cpp](https://github.com/ggml-org/llama.cpp/commit/779b413a673d8c05b3be7c7108bf5d5e45841f9b). Flash Next NVFP4-DQ6_K scored 246/285 on Blackwell with [Basalt](https://github.com/jesdga95/basalt) 0.7.3. Both used 153,600 context. Different engines, templates and quantizations limit hardware and model attribution.

## Blackwell reference

Two GeForce RTX 5060 Ti 16 GB cards, stock NVIDIA 615.71.09, [Basalt speed build](https://github.com/jesdga95/basalt/commit/0a603b553c8f9531212be52755cb6df5def20c33), INT8 KV, 32,768 context. The 27B run used split mode, the others used peer mode. The speed suite predates the separate Flash Next accuracy run. There is no matched Blackwell MMLU score here for 27B or Qwen4.

| Model | Standard decode | Chat decode | Uncached lookup prefill |
|---|---:|---:|---:|
| Qwen3.8 27B QUASAR NVFP4 | 97.2 | 63.3 | 5,551.5 |
| Qwen3.8 Flash Next NVFP4-DQ6_K | 65.5 | 65.1 | 1,184.4 |
| Qwen4 35B-A3B NVFP4 | 150.8 | 127.8 | 2,743.2 |

[Blackwell CSV](blackwell.csv) reports medians and ranges in tokens/s. Standard used 15 responses up to 256 tokens, chat used five 512-token replies and lookup used three roughly 15K prompts with eight-token replies. Some standard and chat requests reused a prefix on Flash Next and Qwen4. Input, cached and output counts are medians. These workloads differ from the Turing archive tests.

An older Turing [llama.cpp build](https://github.com/ggml-org/llama.cpp/commit/918fe468dbaae80bcdaf975c1b368023f2578ead) ran Qwen3.8 27B UD-Q5_K_M at 10.6 tok/s median (6.4–14.2, six short generations, 24 threads, 153,600 context). This was an early baseline with different settings and quantization. Avoid deriving a GPU speedup from it.

## Local preview

Run `python3 -m http.server 8000 --bind 127.0.0.1` in the repository and open [the preview](http://127.0.0.1:8000/). The site reads the three aggregate CSV files directly and has no external runtime dependencies.
