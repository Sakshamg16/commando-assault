# Contributing

Fork the repository, create a branch for your change and open a pull request against `main`. Describe what changes for players and how you checked it. The repository owner reviews and merges contributions.

For code or asset changes, run `npm test` and `npm run check` from the project directory. For changes to combat, missions or difficulty, also run `npm run balance:check` and include the affected mission results. Use `npm run balance:bosses` for encounter changes, `npm run balance:recovery` to test delayed input and checkpoint retries, and `npm run balance:stars` to check that all 15 stars remain attainable. The [verification notes](docs/verification.md) explain these scripted playthroughs.

## License and credits

The [MIT License](LICENSE) covers the contributors’ rights in this project's code, documentation and original game assets. The game uses original sprite sheets, synthesizes its score and effects with Web Audio and includes six locally rendered radio calls. The [soundtrack notes](docs/music-direction.md) credit the voices. See the [art records](docs/art-prompts/README.md) and [game references](docs/research.md) for their origins.

*Commando Assault* and Miniclip are credited as the inspiration. Third-party names, trademarks and material from the original game remain the property of their respective owners. Submit work you have the right to distribute under the project's license.
