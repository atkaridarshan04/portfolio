---
title: "The Model Isn't the Only Thing That Needs to Be Versioned"
deck: "Training-Serving Skew in MLOps"
description: "Why a model file, a fitted encoder and API-side feature code drift apart, and how bundling them into one MLflow PyFunc artifact with code_paths makes a version mean all three."
date: 2026-10-26
updated: 2026-12-30
tags: ["MLOps", "Machine Learning", "MLflow", "Python", "Kubernetes"]
shelf: mlops
series: model-to-serving
part: 1
repo: "https://github.com/atkaridarshan04/mlops-platform-blueprint"
files:
  - pipelines/train.py
  - src/inference/pipeline.py
  - src/preprocessing/encoding.py
  - src/preprocessing/feature_engineering.py
  - argo/template.yml
  - k8s/workloads/inference-service.yml
---

Most ML projects start the same way: train a model, save it, load it in an API, done. It works for a while.

Mine did too. The first serving layer in [mlops-platform-blueprint](https://github.com/atkaridarshan04/mlops-platform-blueprint) loaded a trained model and two fitted preprocessing objects as separate files, and ran the feature engineering in the API's own code. Nothing about it was wrong on the day it shipped. The problem was what it allowed to happen on every day after.

![With four separate parts, a deploy can mix versions and still answer 200 with a wrong number. Packed into one artifact, the parts always share one version.](./the-model-isnt-the-only-thing-that-needs-to-be-versioned/one-artifact-one-version.png)

## A model never sees raw data

It sees the output of a chain: fill in missing values, turn a category into numbers, work out a few ratios. The trained weights only make sense together with that exact chain. Change any link, and the numbers reaching the model mean something slightly different from what it learned.

Training-serving skew is what you get when the chain that ran in training and the chain that runs for a request stop being the same one.

The nasty part is that nothing fails loudly. My encoder is told to ignore categories it hasn't seen:

```python title="src/preprocessing/encoding.py"
    ohe = OneHotEncoder(handle_unknown='ignore', sparse_output=False)
```

That's the right setting for an API; a new category shouldn't take it down. But it also means that an encoder from a different training run doesn't raise an error either. An unknown category becomes zeros, the model predicts on it, and the request returns 200 with a number in it. There's no stack trace for this. There are only results that look slightly off.

## Four parts, four ways to drift

Count them in the old layout: the model file, the imputer file, the encoder file, and the feature code inside the API image. Each had its own life, and nothing described them together.

Copy the new model and forget the encoder, and the chain is broken. The feature code is the worst of the four, because it isn't a file next to the model at all. It ships whenever the API ships.

Rollback makes it worse. Put the old model file back, and the encoder and the feature code are still the new ones. That isn't a rollback; it's a combination nobody ever tested.

The fix isn't more discipline in the deploy checklist. It's making it impossible for the parts to be on different versions.

## One artifact, one version

Everything the model needs now lives in one object:

```python title="src/inference/pipeline.py"
class HousingInferencePipeline(mlflow.pyfunc.PythonModel):
    def __init__(self, imputer, encoder, model):
        self.imputer = imputer
        self.encoder = encoder
        self.model = model

    # ... preprocess() applies the imputer, the encoder and the ratios

    def predict(self, context, model_input: pd.DataFrame, params=None):
        X = self.preprocess(model_input)
        return self.model.predict(X)
```

Training fits the pieces, puts them in this object and logs it to MLflow:

```python title="pipelines/train.py"
mlflow.pyfunc.log_model(
    name="model",
    python_model=inference_pipeline,
    code_paths=["src"],
    pip_requirements="requirements.txt",
    registered_model_name=REGISTERED_MODEL_NAME,
    input_example=input_example,
    signature=signature,
)
```

Three arguments do the work:

- **`code_paths`** copies the source code into the artifact. The feature code can't drift, because it's inside the thing being deployed.
- **`pip_requirements`** records the libraries the objects were saved with.
- **`signature`** describes the raw input, before any preprocessing. Callers send `ocean_proximity` as plain text, and the artifact does the rest.

There's no "which encoder goes with model version 7" question any more, because they were never separate.

> [!note] Use absolute imports
> Inside the artifact, write `from src.preprocessing...`, never a relative import. The server that loads it knows nothing about your repository.

## What changes in practice

**Rollback is one step.** Pointing `production` at version 6 brings back version 6's encoder and feature code along with its weights.

**Callers have nothing to get wrong.** The API and the batch job load the same artifact and send raw columns. No feature code is copied anywhere.

**A changed column fails loudly.** Rename a raw column upstream and the artifact rejects the request, instead of quietly returning a bad number. The raw input is now the thing you have to keep stable.

One question is left: how does the serving layer find this artifact? It can't just use the registry's name for it, and that's [the next part](/writing/mlflow-knows-where-the-model-is-kserve-doesnt-care/).

## When it's more than you need

If the model takes numbers straight from the caller and there's no preprocessing, a plain model file is fine. The day you add a fitted encoder or a computed column, there's a second thing to keep in step, and that's the day to pack them together.
