// jsdom has no canvas and complains whenever one is asked for, so every test starts without one.
HTMLCanvasElement.prototype.getContext = () => null;
