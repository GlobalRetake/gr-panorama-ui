"use strict";

var LogUtil = ( function ()
{
	var _prefixColors = {
		debug: "A0A0A0FF",
		warn: "FFFF00FF",
		net: "DF77FFFF"
	};

	var _pendingMessages = [];
	var _currentColor = null;
	var _flushScheduled = false;
	var _channel = "LOADING";

	var _FlushMessages = function()
	{
		if ( _pendingMessages.length === 0 )
		{
			_flushScheduled = false;
			return;
		}

		var nextColor = _pendingMessages[ 0 ].color;
		if ( nextColor !== _currentColor )
		{
			if ( typeof GameInterfaceAPI !== "undefined" && GameInterfaceAPI.ConsoleCommand )
			{
				GameInterfaceAPI.ConsoleCommand( "log_color LOADING " + nextColor );
			}
			_currentColor = nextColor;
			$.Schedule( 0.01, _FlushMessages );
			return;
		}

		while ( _pendingMessages.length > 0 && _pendingMessages[ 0 ].color === _currentColor )
		{
			var message = _pendingMessages.shift();
			var msgArgs = [ "[" + message.prefix + "] " ].concat( message.args );
			$.Msg.apply( $, msgArgs );
		}

		if ( _pendingMessages.length > 0 )
			$.Schedule( 0.01, _FlushMessages );
		else
			_flushScheduled = false;
	};

	var _Log = function( prefix, args )
	{
		_pendingMessages.push( {
			prefix: prefix,
			color: _prefixColors[ prefix ],
			args: Array.prototype.slice.call( args )
		} );

		if ( !_flushScheduled )
		{
			_flushScheduled = true;
			$.Schedule( 0.01, _FlushMessages );
		}
	};

	return {
		Debug: function() { _Log( "debug", arguments ); },
		Warn: function() { _Log( "warn", arguments ); },
		Net: function() { _Log( "net", arguments ); }
	};
} )();
