import Phaser from 'phaser';
import { makeTextures } from '../art/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }
  create() {
    makeTextures(this);
    this.scene.start('farm');
    this.scene.launch('ui');
  }
}
