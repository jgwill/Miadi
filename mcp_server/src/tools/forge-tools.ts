import { miadiApi } from '../api-client';
import {
  ForgeStateRequest,
  ForgeStateResponse,
  ForgeStateUpdateResponse
} from '../types';

export const forgeTools = {
  /**
   * Get the current forge state
   */
  getForgeState: async (): Promise<ForgeStateResponse> => {
    try {
      return await miadiApi.getForgeState();
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Update the forge state (open/close)
   */
  updateForgeState: async (state: boolean): Promise<ForgeStateUpdateResponse> => {
    try {
      if (typeof state !== 'boolean') {
        throw new Error('State must be a boolean value (true for open, false for closed)');
      }

      const requestBody: ForgeStateRequest = {
        state
      };

      return await miadiApi.updateForgeState(requestBody);
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Get glyph map information
   */
  getGlyphMap: async (): Promise<any> => {
    try {
      return await miadiApi.getGlyphMap();
    } catch (error: any) {
      throw error;
    }
  }
};

export default forgeTools;
