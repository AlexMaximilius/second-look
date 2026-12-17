# The Misfits Fund

*These happy, friendly dogs and cats are just looking for a home.*

A static web page that helps fund the shelter animals who wait longest. Two small models run in the
visitor's browser; there is no server-side inference.

**Live:** https://alexmaximilius.github.io/second-look/

Built for the Kaggle hackathon [PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good).

- **Which photo should lead?** Add several photos of one pet. An image model on your device says
  which is likely to draw the most attention on a listing, says "too close to call" when it cannot
  tell, and sets aside images that do not look like a dog or cat. Photos are never uploaded.
- **Sponsor a long-waiter.** A second model estimates, from a listing's fields, the chance that an
  animal is still waiting after 100 days. Those animals are listed first.
- **Care streak.** Tick off your own pet's daily care and add a fresh photo. The model checks on
  your device that it shows a dog or cat and is not a photo you used before. Each counted day
  releases a small sponsor match to a long-waiting shelter animal, and you can pledge for each week.
- **For rescuers.** Enter a listing to see its estimate and where it lands in the list.

The demo animals are synthetic and checkout is a sandbox: no real money moves.

This repository currently holds the site. The training code and the validation notebook will be
added here when the entry is submitted.

## Run it locally

Serve the `web/` folder with any static server that sends `.mjs` as JavaScript and `.wasm` as
`application/wasm`.

## Licence

Code: Apache License 2.0 (see `LICENSE`). Third-party components are listed in `NOTICE`.
