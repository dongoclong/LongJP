declare module 'seek-bzip' {
  const Bunzip: {
    /** Decodes a whole .bz2 buffer; set multistream for files made of several bzip2 streams. */
    decode(input: Uint8Array, output?: undefined, multistream?: boolean): Buffer;
  };
  export default Bunzip;
}
