# Clothing images for later testing

Discovery only. No image collection has been downloaded and no background-removal or classification tests have been run.

## Practical starting set

Alexey Grigorev's Clothing Dataset:
https://github.com/alexeygrigorev/clothing-dataset

The source describes over 5,000 images across 20 classes. Category labels are supplied in images.csv, and the repository identifies the license as CC0-1.0. The README permits use for any purpose, including commercial use. This is a candidate for assembling a varied sample and checking category predictions against supplied labels. Inspect image quality and category coverage before selecting the sample. Assess cutout quality separately; category labels alone are not segmentation ground truth.

## Optional source for segmentation evaluation

Fashionpedia:
https://fashionpedia.github.io/home/index.html
https://fashionpedia.github.io/home/Fashionpedia_download.html

The project reports segmentation annotations for 27 main apparel categories and 294 attributes, with daily-life, street-style, runway, and online-shopping images. Potentially useful for harder cases and mask comparisons. It includes scenes with several garments, so it is not a direct substitute for the app's intended one-piece-per-photo capture flow.

Rights information:
https://fashionpedia.github.io/home/data_license.html

Fashionpedia's annotations and ontology are CC BY 4.0. Image rights remain with their owners and depend on the original image providers' terms. Review image-level rights before reuse; do not assume annotation licensing also licenses all photographs.

## Proposed later sample

Include similar dark tops, light clothes on light backgrounds, busy backgrounds, flat-lay and hanging views, folds, patterns, long straps, fine knit or lace edges, footwear, bags, and ambiguous garments. Select examples only after inspecting the actual collections; coverage is not yet verified. Reserve user-owned test photos for cases these datasets do not represent.
